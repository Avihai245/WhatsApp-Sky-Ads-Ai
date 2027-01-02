import { NextResponse } from 'next/server';
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account';
import { isUuid } from '@/lib/admin/data';
import { getT } from '@/lib/i18n/translate';
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit';
import { openAiConnection, type ImageOrder } from '@/lib/studio/openai';
import { IMAGE_COLUMNS, PROMPT_MAX, QUALITIES, SHAPES, type Quality, type Shape } from '@/lib/studio/prices';
import { readSource, runImage, startImage } from '@/lib/studio/run';

export const maxDuration = 60;

const PAGE = 24;
const t = getT('Studio');

const refuse = (problem: string, status: number) =>
  NextResponse.json({ error: t(`errors.${problem}`), problem }, { status });

/** The pictures of the business, newest first, and whether more can be made. */
export async function GET(request: Request) {
  try {
    const { supabase, accountId } = await getCurrentAccount();
    const before = new URL(request.url).searchParams.get('before');
    let query = supabase
      .from('studio_images')
      .select(IMAGE_COLUMNS)
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(PAGE + 1);
    if (before && !Number.isNaN(Date.parse(before))) query = query.lt('created_at', before);
    const [{ data, error }, connection] = await Promise.all([query, openAiConnection()]);
    if (error) throw error;
    return NextResponse.json({
      open: connection !== null,
      images: data.slice(0, PAGE),
      more: data.length > PAGE,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

/** Makes one picture. Answers when it is ready, or when it failed. */
export async function POST(request: Request) {
  try {
    const { accountId, userId } = await requireRole('agent');
    const limit = await checkRateLimit(`studio:${accountId}`, { limit: 20, windowMs: 60_000 });
    if (!limit.success) return rateLimitResponse(limit);

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const { id, shape, quality, source } = body ?? {};
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (
      typeof id !== 'string' ||
      !isUuid(id) ||
      prompt.length > PROMPT_MAX ||
      !SHAPES.includes(shape as Shape) ||
      !QUALITIES.includes(quality as Quality)
    ) {
      return refuse('badRequest', 400);
    }
    if (!prompt) return refuse('empty', 400);

    const connection = await openAiConnection();
    if (!connection) return refuse('not_open', 409);
    const picture = typeof source === 'string' ? await readSource(source, accountId) : null;
    if (source && !picture) return refuse('source', 400);

    const order: ImageOrder = {
      prompt,
      shape: shape as Shape,
      quality: quality as Quality,
      source: picture,
      userId,
    };
    const refusal = await startImage(id, accountId, order);
    if (refusal) return refuse(refusal, refusal === 'credits' ? 402 : 409);
    return NextResponse.json({ image: await runImage(connection.key, id, accountId, order) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

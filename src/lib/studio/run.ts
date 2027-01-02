import { supabaseAdmin } from '@/lib/flows/admin-client';
import { accountOwnsMedia } from '@/lib/storage/media-access';
import { mediaProxyUrl, parseMediaUrl } from '@/lib/storage/media-ref';
import { createImage, ImageError, type ImageOrder } from './openai';
import { IMAGE_COLUMNS, type StudioImage } from './prices';

const BUCKET = 'chat-media';
const SOURCE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** The picture a person chose to start from, if it is their business's. */
export async function readSource(url: string, accountId: string): Promise<Blob | null> {
  const ref = parseMediaUrl(url);
  if (!ref || ref.bucket !== BUCKET || !(await accountOwnsMedia(ref.owner, accountId))) return null;
  const { data } = await supabaseAdmin().storage.from(BUCKET).download(ref.path);
  return data && SOURCE_TYPES.includes(data.type) ? data : null;
}

export type StartRefusal = 'plan' | 'suspended' | 'credits' | 'busy' | 'repeated';

/** Takes the credits. Null when the picture may be made. */
export async function startImage(
  id: string,
  accountId: string,
  { userId, prompt, shape, quality, source }: ImageOrder,
): Promise<StartRefusal | null> {
  const { data, error } = await supabaseAdmin().rpc('start_image', {
    p_id: id,
    p_account_id: accountId,
    p_user_id: userId,
    p_prompt: prompt,
    p_shape: shape,
    p_quality: quality,
    p_from_picture: source !== null,
  });
  if (error) throw error;
  return data === 'ok' ? null : (data as StartRefusal);
}

/** Makes a picture that was started. Its credits return if that fails. */
export async function runImage(
  key: string,
  id: string,
  accountId: string,
  order: ImageOrder,
): Promise<StudioImage> {
  const db = supabaseAdmin();
  const files = db.storage.from(BUCKET);
  const path = `account-${accountId}/studio/${id}.jpg`;
  try {
    const { image, costMicros } = await createImage(key, order);
    const upload = await files.upload(path, image, { contentType: 'image/jpeg' });
    if (upload.error) throw upload.error;
    const { data: kept, error } = await db.rpc('finish_image', {
      p_id: id,
      p_media_url: mediaProxyUrl(BUCKET, path),
      p_cost_micros: costMicros,
    });
    if (error) throw error;
    if (!kept) await files.remove([path]);
  } catch (err) {
    console.error(`[studio] picture ${id} was not made:`, err instanceof Error ? err.message : err);
    const { error } = await db.rpc('fail_image', {
      p_id: id,
      p_problem: err instanceof ImageError ? err.problem : 'failed',
    });
    // `release_stuck_images` returns the credits in a few minutes.
    if (error) console.error(`[studio] picture ${id} was not closed:`, error.message);
  }
  const { data, error } = await db.from('studio_images').select(IMAGE_COLUMNS).eq('id', id).single();
  if (error) throw error;
  return data as unknown as StudioImage;
}

/** Deletes a picture with its file. False when there is no such picture. */
export async function deleteImage(
  id: string,
  accountId: string,
  /** Null: whoever made it. */
  madeBy: string | null,
): Promise<boolean> {
  const db = supabaseAdmin();
  let query = db
    .from('studio_images')
    .delete()
    .eq('id', id)
    .eq('account_id', accountId)
    .neq('status', 'working');
  if (madeBy) query = query.eq('created_by', madeBy);
  const { data, error } = await query.select('media_url').maybeSingle();
  if (error) throw error;
  if (!data) return false;
  const ref = parseMediaUrl(data.media_url);
  if (ref) {
    const removed = await db.storage.from(ref.bucket).remove([ref.path]);
    if (removed.error) console.error(`[studio] the file of ${id} stayed:`, removed.error.message);
  }
  return true;
}

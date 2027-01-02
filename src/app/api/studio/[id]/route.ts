import { NextResponse } from 'next/server';
import { isUuid } from '@/lib/admin/data';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { hasMinRole } from '@/lib/auth/roles';
import { getT } from '@/lib/i18n/translate';
import { deleteImage } from '@/lib/studio/run';

const t = getT('Studio');

/** An admin may delete every picture, an agent the ones they made. */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { accountId, userId, role } = await requireRole('agent');
    const { id } = await params;
    const madeBy = hasMinRole(role, 'admin') ? null : userId;
    if (!isUuid(id) || !(await deleteImage(id, accountId, madeBy))) {
      return NextResponse.json({ error: t('errors.notFound') }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}

'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Loader2, MessageSquareText, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/use-auth';
import { saveMedia } from '@/lib/media/download';
import type { StudioImage } from '@/lib/studio/prices';

export function ImageDialog({
  image,
  canChange,
  onClose,
  onChange,
  onTemplate,
  onDelete,
}: {
  image: StudioImage;
  canChange: boolean;
  onClose: () => void;
  onChange: () => void;
  onTemplate: () => void;
  onDelete: () => Promise<void>;
}) {
  const t = useTranslations('Studio');
  const { user, canManageMembers } = useAuth();
  const [busy, setBusy] = useState<'download' | 'delete' | null>(null);
  const [sure, setSure] = useState(false);
  const mayDelete = canManageMembers || (canChange && image.created_by === user?.id);

  const download = async () => {
    setBusy('download');
    try {
      await saveMedia(image.media_url!, () => `sky-studio-${image.id.slice(0, 8)}.jpg`);
    } catch {
      toast.error(t('errors.download'));
    }
    setBusy(null);
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('picture')}</DialogTitle>
          <DialogDescription className="line-clamp-4 break-words" dir="auto">
            {image.prompt}
          </DialogDescription>
        </DialogHeader>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.media_url!} alt={image.prompt} className="mx-auto max-h-[60dvh] rounded-2xl" />
        <div className="flex flex-wrap gap-2">
          {canManageMembers ? (
            <Button onClick={onTemplate}>
              <MessageSquareText aria-hidden />
              {t('template.open')}
            </Button>
          ) : null}
          <Button variant={canManageMembers ? 'outline' : 'default'} onClick={() => void download()} disabled={busy !== null}>
            {busy === 'download' ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
            {t('download')}
          </Button>
          {canChange ? (
            <Button variant="outline" onClick={onChange}>
              <Pencil aria-hidden />
              {t('change')}
            </Button>
          ) : null}
          {mayDelete ? (
            <Button
              variant={sure ? 'destructive' : 'ghost'}
              className="ms-auto"
              disabled={busy !== null}
              onClick={async () => {
                if (!sure) return setSure(true);
                setBusy('delete');
                await onDelete();
                setBusy(null);
              }}
            >
              {busy === 'delete' ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
              {sure ? t('deleteSure') : t('delete')}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

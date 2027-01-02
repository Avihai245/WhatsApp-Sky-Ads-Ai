'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CircleCheck, ExternalLink, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { loadMediaBlob } from '@/lib/media/blob-cache';
import { deleteAccountMedia, uploadAccountMedia } from '@/lib/storage/upload-media';
import type { StudioImage } from '@/lib/studio/prices';
import {
  cleanTemplateName,
  newTemplateName,
  pictureTemplate,
  pictureTemplateBody,
  TEMPLATE_LANGUAGES,
  TEMPLATE_TEXT_MAX,
  type PictureTemplate,
  type TemplateLanguage,
} from '@/lib/studio/template';
import { extractTemplateVariables, TEMPLATE_LIMITS } from '@/lib/whatsapp/template-validators';
import { cn } from '@/lib/utils';

/** A WhatsApp template from a picture of the studio, sent to Meta for approval. */
export function TemplateDialog({ image, onClose }: { image: StudioImage; onClose: () => void }) {
  const t = useTranslations('Studio.template');
  const locale = useLocale();
  const [form, setForm] = useState<PictureTemplate>(() => ({
    name: newTemplateName(),
    language: locale === 'he' ? 'he' : 'en_US',
    text: '',
    greet: false,
    buttonText: '',
    buttonUrl: '',
  }));
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  // The template keeps a picture of its own: deleting the one in the studio
  // must not stop its messages.
  const copy = useRef<{ mediaUrl: string; path: string; used: boolean } | null>(null);
  const set = (values: Partial<PictureTemplate>) => setForm((old) => ({ ...old, ...values }));

  const close = () => {
    if (busy) return;
    if (copy.current && !copy.current.used) {
      void deleteAccountMedia('chat-media', copy.current.path).catch(() => {});
    }
    onClose();
  };

  const send = async () => {
    if (!form.text.trim()) return void toast.error(t('errors.empty'));
    if (extractTemplateVariables(form.text).length > 0) return void toast.error(t('errors.fields'));
    if (!form.buttonText.trim() !== !form.buttonUrl.trim()) return void toast.error(t('errors.button'));
    setBusy(true);
    try {
      if (!copy.current) {
        const blob = await loadMediaBlob(image.media_url!);
        const file = new File([blob], 'studio.jpg', { type: 'image/jpeg' });
        copy.current = { ...(await uploadAccountMedia('chat-media', file)), used: false };
      }
      const res = await fetch('/api/whatsapp/templates/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(pictureTemplate(form, copy.current.mediaUrl, t('sampleName'))),
      });
      // From here on a template may point at the copy, also after a refusal
      // by Meta, which is kept as a draft.
      if (res.ok || res.status >= 429) copy.current.used = true;
      const data = await res.json().catch(() => null);
      if (res.ok) setSent(true);
      else toast.error(data?.error || t('errors.failed'));
    } catch {
      toast.error(t('errors.failed'));
    }
    setBusy(false);
  };

  return (
    <Dialog open onOpenChange={(next) => !next && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('text')}</DialogDescription>
        </DialogHeader>
        {sent ? (
          <div className="flex flex-col items-center gap-4 py-8 text-center" role="status">
            <CircleCheck className="size-10 text-ok" aria-hidden />
            <p className="max-w-sm">{t('sent')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/settings?tab=templates" className={buttonVariants()}>
                {t('toTemplates')}
              </Link>
              <Button variant="outline" onClick={close}>
                {t('back')}
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="grid items-start gap-5 sm:grid-cols-[1fr_16rem]"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="template-text">{t('message')}</Label>
                <Textarea
                  id="template-text"
                  autoFocus
                  dir="auto"
                  rows={5}
                  maxLength={TEMPLATE_TEXT_MAX}
                  value={form.text}
                  onChange={(event) => set({ text: event.target.value })}
                  placeholder={t('placeholder')}
                />
              </div>
              <label className="flex items-center justify-between gap-3 text-sm font-medium">
                {t('greet')}
                <Switch checked={form.greet} onCheckedChange={(greet) => set({ greet })} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="template-button">{t('button')}</Label>
                  <Input
                    id="template-button"
                    dir="auto"
                    maxLength={TEMPLATE_LIMITS.buttonTextMaxLength}
                    value={form.buttonText}
                    onChange={(event) => set({ buttonText: event.target.value })}
                    placeholder={t('buttonPlaceholder')}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="template-url">{t('url')}</Label>
                  <Input
                    id="template-url"
                    dir="ltr"
                    inputMode="url"
                    autoCapitalize="none"
                    value={form.buttonUrl}
                    onChange={(event) => set({ buttonUrl: event.target.value })}
                    placeholder="example.com"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="template-language">{t('language')}</Label>
                  <select
                    id="template-language"
                    className="h-11 w-full rounded-[13px] border border-input bg-[var(--field)] px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
                    value={form.language}
                    onChange={(event) => set({ language: event.target.value as TemplateLanguage })}
                  >
                    {TEMPLATE_LANGUAGES.map((language) => (
                      <option key={language} value={language}>
                        {t(`languages.${language}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="template-name">{t('name')}</Label>
                  <Input
                    id="template-name"
                    dir="ltr"
                    autoCapitalize="none"
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={(event) => set({ name: cleanTemplateName(event.target.value) })}
                  />
                </div>
              </div>
              <Button type="submit" size="lg" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Send className="rtl:-scale-x-100" aria-hidden />}
                {t('send')}
              </Button>
              <p className="text-xs text-muted-foreground">{t('note')}</p>
            </fieldset>

            <div className="order-first mx-auto w-full max-w-64 rounded-2xl bg-muted p-2 sm:order-none" aria-label={t('preview')} role="group">
              <div className="overflow-hidden rounded-xl bg-card text-sm shadow-[var(--lift)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.media_url!} alt={image.prompt} className="max-h-40 w-full object-cover sm:max-h-72" />
                <p
                  dir="auto"
                  className={cn('max-h-48 overflow-y-auto px-3 py-2 break-words whitespace-pre-wrap', !form.text && 'text-muted-foreground')}
                >
                  {pictureTemplateBody({ ...form, text: form.text || t('previewText') }, t('sampleName'))}
                </p>
                {form.buttonText.trim() ? (
                  <p dir="auto" className="flex items-center justify-center gap-1.5 border-t px-3 py-2 font-medium text-sky-text">
                    <ExternalLink className="size-4" aria-hidden />
                    {form.buttonText}
                  </p>
                ) : null}
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

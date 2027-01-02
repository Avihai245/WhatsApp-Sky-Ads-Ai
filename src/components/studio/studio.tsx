'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Coins, ImageIcon, ImagePlus, Loader2, MessageSquareText, Sparkles, TriangleAlert, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/use-auth';
import { useBilling } from '@/hooks/use-billing';
import { deleteAccountMedia, MEDIA_MAX_BYTES_BY_KIND, uploadAccountMedia } from '@/lib/storage/upload-media';
import {
  imageCredits,
  PROMPT_MAX,
  QUALITIES,
  SHAPES,
  SOURCE_CREDITS,
  type Quality,
  type Shape,
  type StudioImage,
} from '@/lib/studio/prices';
import { cn } from '@/lib/utils';
import { BuyCredits } from './buy-credits';
import { ImageDialog } from './image-dialog';
import { TemplateDialog } from './template-dialog';

const IDEAS = ['product', 'sale', 'holiday', 'place'] as const;
const ASPECT: Record<Shape, string> = {
  square: 'aspect-square',
  tall: 'aspect-[9/16]',
  wide: 'aspect-[16/9]',
};

interface Answer {
  open: boolean;
  images: StudioImage[];
  more: boolean;
}

async function readImages(before?: string): Promise<Answer | null> {
  try {
    const res = await fetch(`/api/studio${before ? `?before=${encodeURIComponent(before)}` : ''}`);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** Newer facts about pictures replace older ones; the order stays by time. */
const merge = (old: StudioImage[], fresh: StudioImage[]): StudioImage[] =>
  [...new Map([...old, ...fresh].map((image) => [image.id, image])).values()].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );

/** `path` only for a file uploaded here, which goes when it is taken out. */
interface Source {
  url: string;
  path?: string;
}

export function Studio() {
  const t = useTranslations('Studio');
  const { canSendMessages, canManageMembers } = useAuth();
  const { billing, refresh } = useBilling();
  const [open, setOpen] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const [images, setImages] = useState<StudioImage[]>([]);
  const [more, setMore] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [shape, setShape] = useState<Shape>('square');
  const [quality, setQuality] = useState<Quality>('standard');
  const [source, setSource] = useState<Source | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [buying, setBuying] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const [templating, setTemplating] = useState<StudioImage | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);

  const load = useCallback(async () => {
    const found = await readImages();
    setFailed(!found);
    if (!found) return;
    setOpen(found.open);
    setImages((old) => {
      // Only the first page says whether there are more behind it.
      if (old.length === 0) setMore(found.more);
      return merge(old, found.images);
    });
  }, []);

  useEffect(() => {
    void readImages().then((found) => {
      setFailed(!found);
      if (!found) return;
      setOpen(found.open);
      setImages(found.images);
      setMore(found.more);
    });
  }, []);

  // A phone that was locked loses the answer, never the picture.
  const working = images.some((image) => image.status === 'working');
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => void load(), 4_000);
    return () => {
      clearInterval(timer);
      void refresh();
    };
  }, [working, load, refresh]);

  const price = imageCredits(quality, source !== null);
  const credits = billing?.credits ?? null;
  const short = credits !== null && credits < price;

  const dropSource = () => {
    if (source?.path) void deleteAccountMedia('chat-media', source.path).catch(() => {});
    setSource(null);
  };

  const pick = async (picked: File | undefined) => {
    if (!picked) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(picked.type)) {
      toast.error(t('errors.source'));
      return;
    }
    if (picked.size > MEDIA_MAX_BYTES_BY_KIND.image) {
      toast.error(t('errors.tooBig'));
      return;
    }
    setUploading(true);
    try {
      const { mediaUrl, path } = await uploadAccountMedia('chat-media', picked);
      dropSource();
      setSource({ url: mediaUrl, path });
    } catch {
      toast.error(t('errors.upload'));
    }
    setUploading(false);
  };

  const create = async () => {
    if (sending) return;
    if (!prompt.trim()) {
      toast.error(t('errors.empty'));
      return;
    }
    if (short) {
      setBuying(true);
      return;
    }
    const id = crypto.randomUUID();
    const waiting: StudioImage = {
      id,
      created_by: null,
      prompt: prompt.trim(),
      shape,
      quality,
      from_picture: source !== null,
      credits: price,
      status: 'working',
      problem: null,
      media_url: null,
      created_at: new Date().toISOString(),
    };
    setSending(true);
    setImages((old) => merge(old, [waiting]));
    // The next one can be written while this one is made.
    const release = setTimeout(() => setSending(false), 1_500);
    try {
      const res = await fetch('/api/studio', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, prompt, shape, quality, source: source?.url }),
      });
      // Without an answer of ours the picture may still be on its way.
      const data = await res.json().catch(() => null);
      if (data?.image) {
        setImages((old) => merge(old, [data.image]));
        if (data.image.status === 'failed') toast.error(t(`problems.${data.image.problem ?? 'failed'}`));
      } else if (data?.error) {
        setImages((old) => old.filter((image) => image.id !== id));
        toast.error(data.error);
        if (data.problem === 'credits') setBuying(true);
      } else {
        await settle(id);
      }
    } catch {
      await settle(id);
    }
    clearTimeout(release);
    setSending(false);
    void refresh();
  };

  /** After a lost answer: the picture stays only if the server knows it. */
  const settle = async (id: string) => {
    const found = await readImages();
    if (!found) return;
    const known = found.images.some((image) => image.id === id);
    setImages((old) => merge(known ? old : old.filter((image) => image.id !== id), found.images));
    if (!known) toast.error(t('errors.failed'));
  };

  const remove = async (image: StudioImage) => {
    const res = await fetch(`/api/studio/${image.id}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) {
      toast.error(t('errors.delete'));
      return;
    }
    setShown(null);
    if (source?.url === image.media_url) setSource(null);
    setImages((old) => old.filter(({ id }) => id !== image.id));
  };

  const change = (image: StudioImage) => {
    dropSource();
    setSource({ url: image.media_url! });
    setShape(image.shape);
    setPrompt('');
    setShown(null);
    form.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    form.current?.querySelector('textarea')?.focus({ preventScroll: true });
  };

  const choice =
    'control flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-2 py-2.5 text-center text-sm font-medium has-checked:border-primary has-checked:bg-sky-soft has-checked:text-sky-text has-focus-visible:ring-3 has-focus-visible:ring-ring/50';
  const current = images.find(({ id }) => id === shown);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[23rem_1fr]">
      <form
        ref={form}
        className="scroll-mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <Card>
          <CardContent className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Coins className="size-4 text-primary" aria-hidden />
                {credits === null ? t('loading') : t('credits', { count: credits })}
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => setBuying(true)}>
                {t('buy.open')}
              </Button>
            </div>
            {open === false ? (
              <p className="rounded-2xl bg-sky-soft px-4 py-3 text-sm font-medium text-sky-text">
                {t('errors.not_open')}
              </p>
            ) : null}
            <fieldset disabled={!canSendMessages} className="flex min-w-0 flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label htmlFor="prompt" className="text-sm font-medium">
                  {source ? t('promptChange') : t('prompt')}
                </label>
                <Textarea
                  id="prompt"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  rows={5}
                  maxLength={PROMPT_MAX}
                  placeholder={source ? t('placeholderChange') : t('placeholder')}
                />
                {!prompt && !source ? (
                  <ul className="flex flex-wrap gap-1.5" aria-label={t('ideas.label')}>
                    {IDEAS.map((idea) => (
                      <li key={idea}>
                        <button
                          type="button"
                          onClick={() => setPrompt(t(`ideas.${idea}.text`))}
                          className="control min-h-9 rounded-full px-3 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          {t(`ideas.${idea}.name`)}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              <div className="flex flex-col gap-2">
                <input
                  ref={file}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(event) => {
                    void pick(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                {source ? (
                  <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={source.url} alt={t('source.alt')} className="size-14 rounded-xl object-cover" />
                    <span className="flex-1 text-sm">{t('source.text')}</span>
                    <Button type="button" variant="ghost" size="icon" onClick={dropSource} aria-label={t('source.remove')}>
                      <X />
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={uploading}
                    onClick={() => file.current?.click()}
                  >
                    {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}
                    {t('source.add', { count: SOURCE_CREDITS })}
                  </Button>
                )}
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium">{t('shape')}</legend>
                <div className="grid grid-cols-3 gap-2">
                  {SHAPES.map((value) => (
                    <label key={value} className={choice}>
                      <input
                        type="radio"
                        name="shape"
                        className="sr-only"
                        checked={shape === value}
                        onChange={() => setShape(value)}
                      />
                      <span className="flex h-7 items-center" aria-hidden>
                        <span
                          className={cn(
                            'block rounded-[3px] border-2 border-current',
                            value === 'wide' ? 'w-7' : value === 'tall' ? 'w-3.5' : 'w-5',
                            ASPECT[value],
                          )}
                        />
                      </span>
                      {t(`shapes.${value}`)}
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-medium">{t('quality')}</legend>
                <div className="grid grid-cols-3 gap-2">
                  {QUALITIES.map((value) => (
                    <label key={value} className={choice}>
                      <input
                        type="radio"
                        name="quality"
                        className="sr-only"
                        checked={quality === value}
                        onChange={() => setQuality(value)}
                      />
                      {t(`qualities.${value}`)}
                      <span className="text-xs font-normal opacity-80">
                        {t('credits', { count: imageCredits(value, false) })}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <Button type="submit" size="lg" disabled={!open || sending || uploading}>
                {sending ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
                {short ? t('needCredits') : t('create', { count: price })}
              </Button>
            </fieldset>
            <p className="text-xs text-muted-foreground">{canSendMessages ? t('note') : t('viewer')}</p>
          </CardContent>
        </Card>
      </form>

      <section aria-label={t('gallery')} aria-live="polite" className="min-w-0">
        {failed && images.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[22px] bg-card/60 px-6 py-16 text-center">
            <p>{t('errors.load')}</p>
            <Button variant="outline" onClick={() => void load()}>
              {t('again')}
            </Button>
          </div>
        ) : open === null ? (
          <Loader2 className="mx-auto mt-16 size-6 animate-spin text-muted-foreground" aria-label={t('loading')} />
        ) : images.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-[22px] bg-card/60 px-6 py-16 text-center">
            <ImageIcon className="size-8 text-primary" aria-hidden />
            <p className="font-semibold">{t('empty.title')}</p>
            <p className="max-w-sm text-sm text-muted-foreground">{t('empty.text')}</p>
          </div>
        ) : (
          <>
            <ul className="columns-2 gap-3 sm:gap-4 xl:columns-3">
              {images.map((image) => (
                <li key={image.id} className="mb-3 break-inside-avoid sm:mb-4">
                  {image.status === 'ready' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setShown(image.id)}
                        className={cn(
                          'block w-full overflow-hidden rounded-[18px] bg-muted shadow-[var(--lift)] transition-transform outline-none hover:scale-[1.01] focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none',
                          ASPECT[image.shape],
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={image.media_url!} alt={image.prompt} loading="lazy" className="size-full object-cover" />
                      </button>
                      {canManageMembers ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="mt-1 w-full"
                          onClick={() => setTemplating(image)}
                        >
                          <MessageSquareText aria-hidden />
                          {t('template.open')}
                        </Button>
                      ) : null}
                    </>
                  ) : image.status === 'working' ? (
                    <div
                      className={cn(
                        'flex flex-col items-center justify-center gap-2 rounded-[18px] bg-sky-soft p-3 text-center text-sm text-sky-text',
                        ASPECT[image.shape],
                      )}
                    >
                      <Loader2 className="size-6 animate-spin" aria-hidden />
                      {t('working')}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 rounded-[18px] bg-card p-4 text-sm shadow-[var(--lift)]">
                      <TriangleAlert className="size-5 text-warn" aria-hidden />
                      <p>{t(`problems.${image.problem ?? 'failed'}`)}</p>
                      <p className="line-clamp-2 text-xs text-muted-foreground">{image.prompt}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setPrompt(image.prompt);
                            form.current?.scrollIntoView({ behavior: 'smooth' });
                          }}
                        >
                          {t('usePrompt')}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void remove(image)}>
                          {t('dismiss')}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {more ? (
              <Button
                variant="outline"
                className="mx-auto mt-3 flex"
                onClick={async () => {
                  const found = await readImages(images.at(-1)!.created_at);
                  if (!found) return void toast.error(t('errors.load'));
                  setImages((old) => merge(old, found.images));
                  setMore(found.more);
                }}
              >
                {t('more')}
              </Button>
            ) : null}
          </>
        )}
      </section>

      <BuyCredits open={buying} onClose={() => setBuying(false)} />
      {current ? (
        <ImageDialog
          image={current}
          canChange={canSendMessages}
          onClose={() => setShown(null)}
          onChange={() => change(current)}
          onTemplate={() => {
            setShown(null);
            setTemplating(current);
          }}
          onDelete={() => remove(current)}
        />
      ) : null}
      {templating ? <TemplateDialog image={templating} onClose={() => setTemplating(null)} /> : null}
    </div>
  );
}

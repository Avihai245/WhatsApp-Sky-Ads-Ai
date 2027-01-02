'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export function ErrorScreen({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations('ErrorScreen');
  useEffect(() => console.error(error), [error]);

  return (
    <div role="alert" className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold text-foreground">{t('title')}</h1>
      <p className="text-sm text-muted-foreground">{t('text')}</p>
      <div className="mt-2 flex gap-2">
        <Button onClick={retry}>{t('retry')}</Button>
        {/* A full load: what broke may be held in memory. */}
        <Button variant="outline" onClick={() => window.location.assign('/dashboard')}>
          {t('home')}
        </Button>
      </div>
      {error.digest ? (
        <p className="text-xs text-muted-foreground">
          {t('code')} <bdi>{error.digest}</bdi>
        </p>
      ) : null}
    </div>
  );
}

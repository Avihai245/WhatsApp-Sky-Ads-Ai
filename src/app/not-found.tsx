import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';

/** Outside the website, which has its own (`(site)/[[...slug]]/not-found.tsx`). */
export default async function NotFound() {
  const t = await getTranslations('NotFound');
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold text-foreground">{t('title')}</h1>
      <p className="text-sm text-muted-foreground">{t('text')}</p>
      <form action="/dashboard" className="mt-2">
        <Button type="submit">{t('home')}</Button>
      </form>
    </main>
  );
}

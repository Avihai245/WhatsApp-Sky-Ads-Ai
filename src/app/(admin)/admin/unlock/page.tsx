import { getTranslations } from 'next-intl/server';
import { AuthFrame } from '@/components/auth/auth-frame';
import { UnlockForm } from '@/components/admin/unlock-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { requirePlatformAdmin } from '@/lib/admin/session';

export default async function UnlockPage() {
  const { email } = await requirePlatformAdmin();
  const t = await getTranslations('Admin.unlock');
  return (
    <AuthFrame>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <h1>{t('title')}</h1>
          </CardTitle>
          <CardDescription>
            {t.rich('text', { email: () => <bdi dir="ltr">{email}</bdi> })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UnlockForm />
        </CardContent>
      </Card>
    </AuthFrame>
  );
}

'use client';

import { useTranslations } from 'next-intl';
import { sendCode, unlock } from '@/app/(admin)/admin/actions';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function UnlockForm() {
  const t = useTranslations('Admin.unlock');
  return (
    <div className="flex flex-col gap-5">
      <ActionForm action={sendCode}>
        <SubmitButton variant="outline">{t('send')}</SubmitButton>
      </ActionForm>
      <ActionForm action={unlock}>
        <Label htmlFor="code">{t('code')}</Label>
        <Input
          id="code"
          name="code"
          dir="ltr"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={12}
          className="text-center text-lg tracking-[0.3em]"
        />
        <SubmitButton>{t('open')}</SubmitButton>
      </ActionForm>
    </div>
  );
}

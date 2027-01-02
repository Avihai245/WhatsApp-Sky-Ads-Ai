'use client';

import { useActionState, useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { unstable_rethrow } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface ActionResult {
  ok?: string;
  error?: string;
}

/** A form that runs a server action and shows what came of it. */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: (state: ActionResult, form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations('ActionForm');
  const [result, run] = useActionState(async (state: ActionResult, data: FormData) => {
    try {
      return await action(state, data);
    } catch (error) {
      // A redirect also travels as an error.
      unstable_rethrow(error);
      console.error(error);
      return { error: t('failed') };
    }
  }, {});
  const values = useRef<FormData>(null);
  const form = useRef<HTMLFormElement>(null);

  // React empties a form after its action. What was written has to stay
  // there when it was refused.
  useEffect(() => {
    if (!result.error || !values.current) return;
    for (const [name, value] of values.current) {
      const field = form.current?.elements.namedItem(name);
      if (
        (field instanceof HTMLInputElement && field.type !== 'hidden') ||
        field instanceof HTMLTextAreaElement
      ) {
        field.value = String(value);
      }
    }
  }, [result]);

  return (
    <form
      ref={form}
      action={(data) => {
        values.current = data;
        run(data);
      }}
      className={cn('flex flex-col gap-3', className)}
    >
      {children}
      <p
        role="status"
        className={cn('w-full text-sm empty:hidden', result.error ? 'text-bad' : 'text-ok')}
      >
        {result.error ?? result.ok}
      </p>
    </form>
  );
}

export function SubmitButton({ children, disabled, ...props }: ComponentProps<typeof Button>) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || disabled} {...props}>
      {pending && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}

import { getFormatter, getTranslations } from 'next-intl/server';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Facts, Panel, Stat } from '@/components/admin/parts';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { requireAdmin } from '@/lib/admin/session';
import { usd } from '@/lib/billing/plans';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { IMAGE_MODEL, openAiConnection } from '@/lib/studio/openai';
import { PROBLEMS, type Problem } from '@/lib/studio/prices';
import { saveOpenAi } from '../../actions';

interface StudioNumbers {
  images: number;
  costMicros: number;
  soldMicros: number;
  unusedCredits: number;
  problems: Partial<Record<Problem, number>>;
}

export default async function AdminStudioPage() {
  await requireAdmin();
  const [connection, numbers, t, tProblem, format] = await Promise.all([
    openAiConnection(),
    supabaseAdmin().rpc('admin_studio'),
    getTranslations('Admin.studio'),
    getTranslations('Studio.problems'),
    getFormatter(),
  ]);
  if (numbers.error) throw numbers.error;
  const { images, costMicros, soldMicros, unusedCredits, problems } = numbers.data as StudioNumbers;
  const failed = PROBLEMS.filter((problem) => problems[problem]);
  return (
    <>
      <h1 className="page-title">{t('title')}</h1>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t('images')} value={format.number(images)} />
        <Stat
          label={t('cost')}
          value={<bdi dir="ltr">{usd(costMicros)}</bdi>}
          note={images > 0 && t('costEach', { amount: usd(costMicros / images) })}
        />
        <Stat label={t('sold')} value={<bdi dir="ltr">{usd(soldMicros)}</bdi>} />
        <Stat label={t('unused')} value={format.number(unusedCredits)} />
      </dl>
      <Panel title={t('openai')} text={t('openaiText')}>
        <div className="flex flex-col gap-5">
          {connection && (
            <div className="flex flex-wrap items-center gap-3">
              <Badge className="bg-ok-soft text-ok">{t('connected')}</Badge>
              <span className="text-muted-foreground">
                {t('since', {
                  date: format.dateTime(new Date(connection.connectedAt), { dateStyle: 'medium' }),
                })}
              </span>
              <ActionForm action={saveOpenAi}>
                <input type="hidden" name="disconnect" value="true" />
                <SubmitButton variant="destructive" size="sm">
                  {t('disconnect')}
                </SubmitButton>
              </ActionForm>
            </div>
          )}
          <ActionForm action={saveOpenAi} className="max-w-xl">
            <Label htmlFor="key">{connection ? t('replace') : t('key')}</Label>
            <Input
              id="key"
              name="key"
              type="password"
              dir="ltr"
              required
              autoComplete="off"
              placeholder="sk-proj-..."
              aria-describedby="key-help"
            />
            <ul id="key-help" className="list-disc ps-5 text-muted-foreground">
              <li>{t('help.make')}</li>
              <li>{t('help.verify')}</li>
              <li>{t('help.limit')}</li>
              <li>
                {t('help.model')} <bdi dir="ltr">{IMAGE_MODEL}</bdi>
              </li>
            </ul>
            <SubmitButton className="self-start">{t('connect')}</SubmitButton>
          </ActionForm>
        </div>
      </Panel>
      {failed.length > 0 && (
        <Panel title={t('failed')}>
          <Facts rows={failed.map((problem) => [tProblem(problem), format.number(problems[problem]!)])} />
        </Panel>
      )}
    </>
  );
}

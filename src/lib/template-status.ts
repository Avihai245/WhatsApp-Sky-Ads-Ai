/**
 * Shared display config for message_templates.status.
 *
 * The DB stores Meta's raw enum (DRAFT / APPROVED / PENDING / REJECTED /
 * PAUSED / DISABLED / IN_APPEAL / PENDING_DELETION) — the UI maps it to
 * a human label + dark-theme badge classes here so the template manager,
 * inbox picker, and broadcast picker stay aligned.
 */

import type { MessageTemplateStatus } from '@/types';
import { getT } from '@/lib/i18n/translate';

export interface TemplateStatusDisplay {
  label: string;
  classes: string;
}

const t = getT('TemplateStatus');

export const templateStatusConfig: Record<
  MessageTemplateStatus,
  TemplateStatusDisplay
> = {
  DRAFT: {
    get label() { return t('DRAFT'); },
    classes: 'bg-muted text-muted-foreground border-border',
  },
  PENDING: {
    get label() { return t('PENDING'); },
    classes: 'bg-warn-soft text-warn border-warn/25',
  },
  APPROVED: {
    get label() { return t('APPROVED'); },
    classes: 'bg-primary/20 text-primary border-primary/30',
  },
  REJECTED: {
    get label() { return t('REJECTED'); },
    classes: 'bg-bad-soft text-bad border-bad/25',
  },
  PAUSED: {
    get label() { return t('PAUSED'); },
    classes: 'bg-warn-soft text-warn border-warn/25',
  },
  DISABLED: {
    get label() { return t('DISABLED'); },
    classes: 'bg-bad-soft text-bad border-bad/25',
  },
  IN_APPEAL: {
    get label() { return t('IN_APPEAL'); },
    classes: 'bg-sky-soft text-sky-text border-sky/25',
  },
  PENDING_DELETION: {
    get label() { return t('PENDING_DELETION'); },
    classes: 'bg-muted text-muted-foreground border-border',
  },
};

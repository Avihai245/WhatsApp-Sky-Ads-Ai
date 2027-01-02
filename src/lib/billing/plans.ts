// The prices and limits we publish. The database enforces them from its own
// tables (`plans`, `message_fees`, migration 078); tests/isolation/billing
// checks that both say the same.

export const PLAN_IDS = ['starter', 'pro', 'business'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface Plan {
  cents: number;
  members: number;
  contacts: number;
  /** Active at the same time. Null: no limit. */
  automations: number | null;
  flows: boolean;
  ai: boolean;
  api: boolean;
}

export const PLANS: Record<PlanId, Plan> = {
  starter: { cents: 490, members: 2, contacts: 1_000, automations: 3, flows: false, ai: false, api: false },
  pro: { cents: 990, members: 5, contacts: 10_000, automations: null, flows: true, ai: true, api: false },
  business: { cents: 1990, members: 15, contacts: 50_000, automations: null, flows: true, ai: true, api: true },
};

export const TRIAL_DAYS = 14;
/** Every business gets the plan's full power while it tries the product. */
export const TRIAL_PLAN: PlanId = 'pro';
/** Days a business keeps working after a card was refused. */
export const GRACE_DAYS = 7;

export const MESSAGE_KINDS = ['marketing', 'utility', 'authentication', 'reply'] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const MICROS = 1_000_000;
/** Our fee for a delivered message, on top of Meta's own price. */
export const MESSAGE_FEES: Record<MessageKind, number> = {
  marketing: 20_000,
  utility: 8_000,
  authentication: 8_000,
  reply: 6_000,
};

/** Above this many marketing messages in a calendar month, each one costs less. */
export const MARKETING_VOLUME = { above: 5_000, micros: 15_000 } as const;

/** Our fee for delivering this many messages in one month. */
export const feesFor = (kind: MessageKind, count: number): number => {
  const cheaper = kind === 'marketing' ? Math.max(0, count - MARKETING_VOLUME.above) : 0;
  return (count - cheaper) * MESSAGE_FEES[kind] + cheaper * MARKETING_VOLUME.micros;
};

export const WELCOME_MICROS = 1_000_000;
/** What can be added to the balance at once. */
export const TOPUP_CENTS = [1_000, 2_500, 5_000, 10_000] as const;
/** An automatic top-up starts under one of these. */
export const REFILL_BELOW_MICROS = [2_000_000, 5_000_000, 10_000_000] as const;

export type BillingState = 'trial' | 'active' | 'grace' | 'locked' | 'suspended';

export interface Usage {
  members: number;
  invitations: number;
  contacts: number;
  automations: number;
  flows: number;
}

/** What `my_billing()` and `account_billing()` answer. */
export interface Billing {
  plan: PlanId;
  state: BillingState;
  /** Has a subscription at Stripe. */
  paying: boolean;
  trialEndsAt: string;
  periodEnd: string | null;
  cancelAt: string | null;
  pastDueSince: string | null;
  availableMicros: number;
  heldMicros: number;
  /** For the image studio. */
  credits: number;
  autoRefill: boolean;
  refillBelowMicros: number;
  refillCents: number;
  refillFailedAt: string | null;
  card: string | null;
  usage: Usage;
}

export const isPlanId = (value: unknown): value is PlanId =>
  PLAN_IDS.includes(value as PlanId);

export const isOpen = (state: BillingState): boolean =>
  state !== 'locked' && state !== 'suspended';

export type LimitedThing = 'members' | 'contacts' | 'automations' | 'flows';

/** What has to be reduced before a business fits a plan. Empty: it fits. */
export function overLimit(usage: Usage, planId: PlanId): LimitedThing[] {
  const plan = PLANS[planId];
  const over: LimitedThing[] = [];
  if (usage.members > plan.members) over.push('members');
  if (usage.contacts > plan.contacts) over.push('contacts');
  if (plan.automations !== null && usage.automations > plan.automations) over.push('automations');
  if (!plan.flows && usage.flows > 0) over.push('flows');
  return over;
}

/** The fee group of a template, by Meta's category. */
export function templateKind(category: string | null | undefined): MessageKind {
  const kind = category?.toLowerCase();
  // A template we do not know the category of is charged as Meta does by
  // default: marketing.
  return kind === 'utility' || kind === 'authentication' ? kind : 'marketing';
}

/** 1234567 -> "$1.23"; fees under a cent keep their digits: 8000 -> "$0.008". */
export function usd(micros: number): string {
  const value = micros / MICROS;
  const small = value !== 0 && Math.abs(value) < 0.1;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: small ? 4 : 2,
  }).format(value);
}

export const centsToMicros = (cents: number): number => cents * 10_000;

import { supabaseAdmin } from '@/lib/flows/admin-client';
import type { BillingState, PlanId } from '@/lib/billing/plans';

// Callers are admin pages, and each has called requireAdmin() first.

export interface Overview {
  accounts: number;
  newAccounts: number;
  newAccountsBefore: number;
  states: Partial<Record<BillingState, number>>;
  paying: Partial<Record<PlanId, number>>;
  monthlyCents: number;
  income: { subscription?: number; topup?: number };
  fees: number;
  messages: number;
  balances: number;
  days: { day: string; messages: number; accounts: number }[];
  health: {
    lastJobAt: string | null;
    failedCalls: number;
    waitingEvents: number;
    lostEvents: number;
    sending: number;
    paused: number;
    brokenNumbers: number;
    numbers: number;
    refusedRefills: number;
    openTickets: number;
  };
}

export async function getOverview(): Promise<Overview> {
  const { data, error } = await supabaseAdmin().rpc('admin_overview');
  if (error) throw error;
  return data as Overview;
}

export interface AccountRow {
  id: string;
  name: string;
  owner_email: string | null;
  created_at: string;
  plan: PlanId;
  state: BillingState;
  paying: boolean;
  balance_micros: number;
  members: number;
  contacts: number;
  messages: number;
  phone: string | null;
  phone_problem: string | null;
  last_message_at: string | null;
  total: number;
}

export async function getAccounts(filter: {
  search?: string;
  state?: BillingState;
  id?: string;
  limit?: number;
  offset?: number;
}): Promise<AccountRow[]> {
  const { data, error } = await supabaseAdmin().rpc('admin_accounts', {
    p_search: filter.search ?? null,
    p_state: filter.state ?? null,
    p_id: filter.id ?? null,
    p_limit: filter.limit ?? 25,
    p_offset: filter.offset ?? 0,
  });
  if (error) throw error;
  return data as AccountRow[];
}

export const isOverdue = (at: string | null, ms: number): boolean =>
  !at || Date.now() - Date.parse(at) > ms;

export const isUuid = (value: string): boolean =>
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

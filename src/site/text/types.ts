import type { MessageKind, PlanId } from '@/lib/billing/plans';

type Pair = [title: string, text: string];

export interface SiteText {
  nav: Record<'menu' | 'close' | 'features' | 'pricing' | 'security' | 'guides' | 'blog' | 'login' | 'start' | 'toApp' | 'skip', string>;
  home: {
    metaTitle: string;
    metaDescription: string;
    kind: string;
    title: string;
    sub: string;
    see: string;
    note: string;
    pause: string;
    play: string;
    chips: string[];
    chat: { in1: string; out1: string; in2: string; done: string };
    change: { title: string; text: string; today: string; ours: string; rows: Pair[] };
    inbox: { title: string; text: string; alt: string; points: Pair[] };
    sales: { title: string; text: string; alt: string };
    broadcast: { title: string; text: string; alt: string };
    auto: { title: string; text: string; when: string; then: string; steps: string[] };
    start: { title: string; steps: Pair[] };
    price: { title: string; text: string; more: string; from: string };
    trust: { title: string; points: Pair[]; more: string };
    faq: { title: string; items: Pair[] };
    end: { title: string; text: string };
  };
  features: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    sub: string;
    groups: { id: string; title: string; text: string; items: string[] }[];
  };
  pricing: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    sub: string;
    perMonth: string;
    popular: string;
    for: Record<PlanId, string>;
    members: (n: number) => string;
    contacts: (n: number) => string;
    automations: (n: number | null) => string;
    flows: string;
    ai: string;
    api: string;
    choose: string;
    trial: string;
    fees: { title: string; text: string; message: string; ours: string; kinds: Record<MessageKind, string>; volume: (n: number) => string; inbound: string; free: string; meta: string };
    calculator: {
      title: string;
      text: string;
      country: string;
      countries: [code: string, name: string][];
      kinds: Record<string, string>;
      ours: string;
      meta: string;
      total: string;
      note: string;
    };
    faq: { title: string; items: Pair[] };
  };
  security: { metaTitle: string; metaDescription: string; title: string; sub: string; groups: { title: string; items: string[] }[]; report: string };
  guides: { metaTitle: string; metaDescription: string; title: string; sub: string };
  blog: { metaTitle: string; metaDescription: string; title: string; sub: string };
  article: { by: string; updated: string; contents: string; next: string; sources: string; all: string; allGuides: string };
  legal: { group: string; short: string; original: string | null; others: string };
  footer: { about: string; product: string; learn: string; account: string; signUp: string; contact: string; note: string; language: string };
  notFound: { title: string; text: string; home: string };
}

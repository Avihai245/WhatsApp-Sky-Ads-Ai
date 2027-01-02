import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { requirePlatformAdmin } from '@/lib/admin/session';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requirePlatformAdmin();
  return children;
}

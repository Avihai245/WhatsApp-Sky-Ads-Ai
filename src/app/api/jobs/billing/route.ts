import { NextResponse } from 'next/server';
import { runRefills } from '@/lib/billing/checkout';
import { refuseJob } from '@/lib/jobs/authorize';

export const maxDuration = 60;

export async function POST(request: Request) {
  return refuseJob(request) ?? NextResponse.json(await runRefills());
}

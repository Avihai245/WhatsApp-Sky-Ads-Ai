import { NextResponse } from 'next/server';
import { runConversions } from '@/lib/conversions/run';
import { refuseJob } from '@/lib/jobs/authorize';

export const maxDuration = 60;

export async function POST(request: Request) {
  return refuseJob(request) ?? NextResponse.json(await runConversions());
}

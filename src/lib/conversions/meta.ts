import { MetaApiError, readMetaError } from '@/lib/whatsapp/meta-api';
import { metaApiBase } from '@/lib/whatsapp/meta-version';
import type { Conversion } from './names';

const META_NAME: Record<Conversion, string> = {
  lead: 'LeadSubmitted',
  qualified: 'QualifiedLead',
  purchase: 'Purchase',
};

export interface ConversionEvent {
  id: string;
  event: Conversion;
  clid: string;
  waba_id: string;
  value: number | string | null;
  currency: string | null;
  happened_at: string;
}

/**
 * What Meta gets: the click and what came of it. Never a name, a phone
 * number or a message: Meta already knows who clicked.
 * https://developers.facebook.com/documentation/ads-commerce/conversions-api/business-messaging
 */
export function metaEvent(row: ConversionEvent) {
  return {
    event_name: META_NAME[row.event],
    event_time: Math.floor(Date.parse(row.happened_at) / 1000),
    event_id: row.id,
    action_source: 'business_messaging',
    messaging_channel: 'whatsapp',
    user_data: { whatsapp_business_account_id: row.waba_id, ctwa_clid: row.clid },
    ...(row.event === 'purchase'
      ? { custom_data: { value: Number(row.value), currency: row.currency } }
      : {}),
  };
}

async function post(path: string, accessToken: string, body?: unknown): Promise<unknown> {
  const response = await fetch(`${metaApiBase()}/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw await readMetaError(response, `Meta API error: ${response.status}`);
  return response.json();
}

/** Where the events of a WhatsApp account go. Meta gives the same one back when it exists. */
export async function openDataset(wabaId: string, accessToken: string): Promise<string> {
  const { id } = (await post(`${wabaId}/dataset`, accessToken)) as { id?: string };
  if (!id) throw new MetaApiError('Meta returned no dataset', { httpStatus: 502 });
  return id;
}

export async function sendConversion(
  datasetId: string,
  accessToken: string,
  row: ConversionEvent,
): Promise<void> {
  await post(`${datasetId}/events`, accessToken, { data: [metaEvent(row)] });
}

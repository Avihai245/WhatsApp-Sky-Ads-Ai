import { supabaseAdmin } from '@/lib/flows/admin-client';
import { decrypt, encrypt } from '@/lib/whatsapp/encryption';

/** Settings of the whole product, stored encrypted. Server only. */
export async function getPlatformSetting<T>(key: string): Promise<T | null> {
  const { data, error } = await supabaseAdmin()
    .from('platform_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle();
  if (error) throw error;
  return data ? (JSON.parse(decrypt(data.value)) as T) : null;
}

export async function setPlatformSetting(key: string, value: unknown): Promise<void> {
  const table = supabaseAdmin().from('platform_settings');
  const { error } =
    value === null
      ? await table.delete().eq('key', key)
      : await table.upsert({
          key,
          value: encrypt(JSON.stringify(value)),
          updated_at: new Date().toISOString(),
        });
  if (error) throw error;
}

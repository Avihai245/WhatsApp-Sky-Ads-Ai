import type { SupabaseClient } from '@supabase/supabase-js';
import { toCsv } from '@/lib/csv';
import { fetchAllPages } from '@/lib/supabase/paged-query';

interface ExportRow {
  phone: string;
  name: string | null;
  email: string | null;
  company: string | null;
  created_at: string;
  marketing_stopped_at: string | null;
  contact_tags: { tags: { name: string } | null }[];
  contact_custom_values: { custom_field_id: string; value: string | null }[];
}

/**
 * All contacts as a CSV file. The first columns are named as the import
 * reads them, so the file can be brought back in.
 */
export async function contactsCsv(db: SupabaseClient, accountId: string): Promise<string> {
  const [fields, contacts] = await Promise.all([
    db.from('custom_fields').select('id, field_name').eq('account_id', accountId).order('created_at'),
    fetchAllPages<ExportRow>((from, to) =>
      db
        .from('contacts')
        .select(
          'phone, name, email, company, created_at, marketing_stopped_at, contact_tags(tags(name)), contact_custom_values(custom_field_id, value)',
        )
        .eq('account_id', accountId)
        .order('created_at')
        .order('id')
        .range(from, to)
        .overrideTypes<ExportRow[], { merge: false }>(),
    ),
  ]);
  if (fields.error) throw fields.error;

  return toCsv([
    ['phone', 'name', 'email', 'company', 'tags', 'created_at', 'marketing_stopped_at', ...fields.data.map((f) => f.field_name)],
    ...contacts.map((contact) => [
      contact.phone,
      contact.name ?? '',
      contact.email ?? '',
      contact.company ?? '',
      contact.contact_tags.flatMap(({ tags }) => tags?.name ?? []).join('; '),
      contact.created_at,
      contact.marketing_stopped_at ?? '',
      ...fields.data.map(
        (field) =>
          contact.contact_custom_values.find((v) => v.custom_field_id === field.id)?.value ?? '',
      ),
    ]),
  ]);
}

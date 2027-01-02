// Amplify gives the variables from its console to the build only, not to the
// running server. This copies the ones the server reads into .env.production,
// which Next.js loads at start, and fails the build when one is missing.
import { writeFileSync } from 'node:fs';

const required = [
  'NEXT_PUBLIC_SITE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'ENCRYPTION_KEY',
  'JOBS_SECRET',
];
const optional = ['ADMIN_EMAILS', 'ENCRYPTION_KEYS', 'META_APP_ID', 'META_APP_SECRET', 'META_SIGNUP_CONFIG_ID', 'META_WEBHOOK_VERIFY_TOKEN', 'META_API_VERSION'];

const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`Missing in the Amplify environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const lines = [...required, ...optional]
  .filter((name) => process.env[name])
  // Next.js expands $ in these files.
  .map((name) => `${name}=${JSON.stringify(process.env[name]).replaceAll('$', '\\$')}`);
writeFileSync('.env.production', lines.join('\n') + '\n', { mode: 0o600 });

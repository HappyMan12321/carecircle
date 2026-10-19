import { loadEnvFile } from 'node:process';

loadEnvFile(process.argv[2] || '.vercel/.env.production.local');

for (const name of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_APP_URL']) {
  const value = process.env[name];
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must contain a valid HTTPS URL, not a hidden-value placeholder.`);
  }
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error(`${name} must contain an HTTPS URL without embedded credentials.`);
}

const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
if (!key.startsWith('sb_publishable_') && !/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key))
  throw new Error('The Supabase public key is missing or is a hidden-value placeholder.');
if (!['true', 'false'].includes(process.env.AI_SUMMARY_ENABLED))
  throw new Error('AI_SUMMARY_ENABLED must be explicitly true or false.');

console.log('Production public configuration is valid.');

import { ok } from '@/lib/errors';
export function GET() {
  return ok({ status: 'ok', application: 'CareCircle' });
}

import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function ok(data: unknown, status = 200) {
  return NextResponse.json(
    { data, error: null },
    { status, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
export function fail(error: unknown) {
  if (error instanceof ZodError)
    return NextResponse.json(
      {
        data: null,
        error: {
          code: 'VALIDATION_ERROR',
          message: error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; '),
        },
      },
      { status: 422 },
    );
  if (error instanceof AppError)
    return NextResponse.json(
      { data: null, error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  return NextResponse.json(
    {
      data: null,
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
    },
    { status: 500 },
  );
}
export function databaseError(error: { code?: string; message?: string } | null) {
  if (!error) return;
  if (error.code === '42501')
    throw new AppError('FORBIDDEN', 'You do not have permission to perform this action.', 403);
  if (error.code === 'P0002') throw new AppError('NOT_FOUND', 'This item is unavailable.', 404);
  if (['23514', '23503', '23505', 'P0001', '22023'].includes(error.code || ''))
    throw new AppError(
      'CONFLICT',
      'The change could not be saved. Check membership, assignment, and current state.',
      409,
    );
  throw new AppError('DATABASE_ERROR', 'The data service is unavailable. Please try again.', 503);
}

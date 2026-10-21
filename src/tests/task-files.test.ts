import { describe, it, expect } from 'vitest';
import {
  MAX_FILE_BYTES,
  safeFileName,
  validateTaskFile,
  taskFileMime,
  validStoredFileName,
} from '@/features/circles/task-files';
describe('task attachments', () => {
  it('accepts supported nonempty files and rejects mismatched extensions, empty and oversized files', () => {
    expect(validateTaskFile({ name: 'receipt.pdf', type: 'application/pdf', size: 100 })).toBe('');
    expect(validateTaskFile({ name: 'receipt.html', type: 'application/pdf', size: 100 })).not.toBe(
      '',
    );
    expect(validateTaskFile({ name: 'receipt.pdf', type: 'application/pdf', size: 0 })).not.toBe(
      '',
    );
    expect(
      validateTaskFile({ name: 'receipt.pdf', type: 'application/pdf', size: MAX_FILE_BYTES + 1 }),
    ).not.toBe('');
  });
  it('removes path separators and unsafe header characters from attachment names', () => {
    expect(safeFileName('../a/"receipt"\r\n.pdf')).not.toMatch(/[\/"\r\n]/);
    expect(safeFileName('x'.repeat(200) + '.pdf')).toHaveLength(120);
  });
});

it('only previews the supported safe types and rejects names that escape the completion folder', () => {
  expect(taskFileMime('receipt.PDF')).toBe('application/pdf');
  expect(taskFileMime('notes.txt')).toBe('text/plain');
  expect(taskFileMime('image.svg')).toBeNull();
  expect(taskFileMime('receipt.html')).toBeNull();
  expect(validStoredFileName('50000000-0000-4000-8000-000000000001_receipt.pdf')).toBe(true);
  expect(validStoredFileName('../receipt.pdf')).toBe(false);
});

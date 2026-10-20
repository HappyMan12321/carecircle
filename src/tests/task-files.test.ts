import { describe, it, expect } from 'vitest';
import { MAX_FILE_BYTES, safeFileName, validateTaskFile } from '@/features/circles/task-files';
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

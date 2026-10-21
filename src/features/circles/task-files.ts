export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const TASK_FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.txt';
const extensions: Record<string, string[]> = {
  'application/pdf': ['pdf'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'text/plain': ['txt'],
};
export function validateTaskFile(file: { name: string; type: string; size: number }) {
  if (!file.size) return 'Choose a file that is not empty.';
  if (file.size > MAX_FILE_BYTES) return 'Choose a file smaller than 4 MB.';
  if (!extensions[file.type]?.includes(file.name.split('.').pop()?.toLowerCase() || ''))
    return 'Choose a PDF, JPG, PNG, WebP or plain text file.';
  return '';
}
export function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(-120) || 'file';
}

export function taskFileMime(name: string): string | null {
  const extension = name.split('.').pop()?.toLowerCase();
  return (
    Object.entries(extensions).find(([, names]) => names.includes(extension || ''))?.[0] || null
  );
}
export function validStoredFileName(name: string) {
  return /^[a-f0-9-]{36}_[a-zA-Z0-9._ -]{1,120}$/.test(name);
}

'use client';
import { useEffect, useState } from 'react';
import { MAX_FILE_BYTES, taskFileMime } from '@/features/circles/task-files';
export function AttachmentPreview({
  name,
  source,
  onClose,
}: {
  name: string;
  source: string;
  onClose: () => void;
}) {
  const [preview, setPreview] = useState<{
    url?: string;
    text?: string;
    truncated?: boolean;
    error?: string;
  }>({});
  const mime = taskFileMime(name);
  useEffect(() => {
    const controller = new AbortController();
    let current = true,
      objectUrl: string | undefined;
    async function load() {
      try {
        if (!mime) throw new Error('Preview is not available for this file. Use Download instead.');
        const response = await fetch(source, { cache: 'no-store', signal: controller.signal });
        if (!response.ok)
          throw new Error(
            response.status === 401 || response.status === 403
              ? 'Sign in with current circle access to preview this file.'
              : 'This file could not be previewed. It may have been removed.',
          );
        const blob = await response.blob();
        if (blob.size > MAX_FILE_BYTES)
          throw new Error('This file is too large to preview. Use Download instead.');
        if (!current) return;
        if (mime === 'text/plain') {
          const text = await blob.slice(0, 128 * 1024).text();
          if (current) setPreview({ text, truncated: blob.size > 128 * 1024 });
        } else {
          objectUrl = URL.createObjectURL(new Blob([blob], { type: mime }));
          if (current) setPreview({ url: objectUrl });
        }
      } catch (e) {
        if (current && !controller.signal.aborted)
          setPreview({
            error: e instanceof Error ? e.message : 'Unable to preview. Use Download instead.',
          });
      }
    }
    void load();
    return () => {
      current = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [source, mime]);
  return (
    <section className="attachment-preview" aria-label={`Preview of ${name}`}>
      <div className="attachment-preview-heading">
        <h4>{name}</h4>
        <button type="button" className="btn secondary" onClick={onClose}>
          Close preview
        </button>
      </div>
      {preview.error ? (
        <p role="alert">{preview.error}</p>
      ) : preview.text !== undefined ? (
        <>
          <pre>{preview.text}</pre>
          {preview.truncated && <p>Showing the first 128 KB. Download to read the full file.</p>}
        </>
      ) : preview.url ? (
        mime?.startsWith('image/') ? (
          // Private Blob URLs are already sized and cannot use the public image optimizer.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview.url}
            alt={`Attachment: ${name}`}
            onError={() =>
              setPreview({ error: 'This image could not be displayed. Use Download instead.' })
            }
          />
        ) : (
          <>
            <iframe src={preview.url} title={`PDF preview: ${name}`} referrerPolicy="no-referrer" />
            <p className="muted">
              PDF previews use your browser’s viewer. If it cannot display this file, use Download.
            </p>
          </>
        )
      ) : (
        <p role="status">Loading preview…</p>
      )}
    </section>
  );
}

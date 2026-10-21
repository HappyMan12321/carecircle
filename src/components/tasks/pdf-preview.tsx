'use client';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

export function PdfPreview({ file, name }: { file: Blob; name: string }) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [width, setWidth] = useState(300);
  const [rendered, setRendered] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const renderKey = `${page}:${width}`;
  useEffect(() => {
    let current = true;
    let task: PDFDocumentLoadingTask | undefined;
    async function load() {
      try {
        const pdf = await import('pdfjs-dist');
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!current) return;
        pdf.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
        task = pdf.getDocument({
          data: bytes,
          cMapUrl: '/pdfjs/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/pdfjs/standard_fonts/',
          wasmUrl: '/pdfjs/wasm/',
        });
        const loaded = await task.promise;
        if (current) setDocument(loaded);
      } catch (e) {
        if (current)
          setError(
            e instanceof Error && e.name === 'PasswordException'
              ? 'This PDF needs a password. Download it to open it in your PDF reader.'
              : 'This PDF could not be displayed. Use Download instead.',
          );
      }
    }
    void load();
    return () => {
      current = false;
      void task?.destroy();
    };
  }, [file]);
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(1, Math.round(entry.contentRect.width)));
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!document || !canvas.current) return;
    let current = true;
    let render: RenderTask | undefined;
    async function draw() {
      try {
        const pdfPage = await document!.getPage(page);
        if (!current || !canvas.current) return;
        const base = pdfPage.getViewport({ scale: 1 });
        // Bound canvas memory even for unusually large page dimensions.
        const scale = Math.min(
          (width * Math.min(devicePixelRatio || 1, 2)) / base.width,
          1600 / base.width,
          2000 / base.height,
        );
        const viewport = pdfPage.getViewport({ scale });
        canvas.current.width = Math.ceil(viewport.width);
        canvas.current.height = Math.ceil(viewport.height);
        render = pdfPage.render({ canvas: canvas.current, viewport });
        await render.promise;
        if (!current) return;
        setRendered(renderKey);
        const content = await pdfPage.getTextContent();
        if (current)
          setText(
            content.items
              .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
              .join('')
              .slice(0, 128 * 1024),
          );
      } catch (e) {
        if (current && !(e instanceof Error && e.name === 'RenderingCancelledException'))
          setError('This PDF page could not be displayed. Use Download instead.');
      }
    }
    void draw();
    return () => {
      current = false;
      render?.cancel();
    };
  }, [document, page, width, renderKey]);
  const loading = !document || rendered !== renderKey;
  return (
    <div ref={container} className="pdf-preview">
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          {document && (
            <div className="pdf-page-controls">
              <button
                type="button"
                className="btn secondary"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous page
              </button>
              <span aria-live="polite">
                Page {page} of {document.numPages}
              </span>
              <button
                type="button"
                className="btn secondary"
                disabled={page >= document.numPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next page
              </button>
            </div>
          )}
          {loading && <p role="status">Loading PDF page…</p>}
          <canvas
            ref={canvas}
            hidden={loading}
            role="img"
            aria-label={`PDF page ${page}${document ? ` of ${document.numPages}` : ''}: ${name}`}
          />
          {!loading && text && (
            <details>
              <summary>Read page text</summary>
              <pre>{text}</pre>
            </details>
          )}
          <p className="muted">For the original document, use Download.</p>
        </>
      )}
    </div>
  );
}

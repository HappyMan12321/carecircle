import { cp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const source = new URL('../node_modules/pdfjs-dist/', import.meta.url);
const target = new URL('../public/pdfjs/', import.meta.url);
await mkdir(target, { recursive: true });
for (const name of ['LICENSE', 'build/pdf.worker.min.mjs', 'cmaps', 'standard_fonts', 'wasm']) {
  await cp(new URL(name, source), new URL(name.replace('build/', ''), target), { recursive: true });
}
console.log('PDF preview assets ready:', fileURLToPath(target));

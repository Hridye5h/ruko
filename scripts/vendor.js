// Copies the few library files the page needs into vendor/, so the site is
// plain static files and never loads anything from another server.
import { cpSync, mkdirSync } from 'node:fs';

const nm = 'node_modules';
mkdirSync('vendor/tesseract', { recursive: true });
mkdirSync('vendor/mukta', { recursive: true });
const copy = (from, to) => cpSync(`${nm}/${from}`, `vendor/${to}`);

copy('tesseract.js/dist/tesseract.esm.min.js', 'tesseract/tesseract.esm.min.js');
copy('tesseract.js/dist/worker.min.js', 'tesseract/worker.min.js');
copy('tesseract.js/LICENSE.md', 'tesseract/LICENSE.md');
for (const kind of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
  copy(`tesseract.js-core/tesseract-core-${kind}.wasm.js`, `tesseract/tesseract-core-${kind}.wasm.js`);
}
for (const lang of ['eng', 'hin']) {
  copy(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`, `tesseract/${lang}.traineddata.gz`);
}
for (const script of ['latin', 'devanagari']) {
  for (const weight of [400, 700]) copy(`@fontsource/mukta/files/mukta-${script}-${weight}-normal.woff2`, `mukta/${script}-${weight}.woff2`);
}
copy('@fontsource/mukta/LICENSE', 'mukta/LICENSE');

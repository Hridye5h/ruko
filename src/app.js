import { check, highlights } from './engine.js';
import { words, examples } from './words.js';
import { mask, reportText, reportUrl, ISSUES } from './report.js';
import { update } from './version.js';

const $ = (id) => document.getElementById(id);
const message = $('message');
let lang = 'en';
let last = null; // { text, result } currently shown
let status = ''; // key in words

const SIGNS = {
  red: { word: 'रुको', y: 116, back: 'M59 4h82l55 55v82l-55 55H59L4 141V59z', line: 'M63 14h74l49 49v74l-49 49H63l-49-49V63z' },
  yellow: { word: 'सोचो', y: 148, back: 'M100 10q7 0 11 7l83 150q8 17-11 19H17q-19-2-11-19L89 17q4-7 11-7z', line: 'M100 27L183 175H17z' },
  none: { word: 'जांचो', y: 116, back: 'M100 4a96 96 0 1 0 .1 0z', line: 'M100 15a85 85 0 1 0 .1 0z' },
};

function el(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function setStatus(key) {
  status = key;
  $('status').textContent = key ? words[lang][key] : '';
}

function closeReport() {
  $('report').hidden = true;
  $('wrong').setAttribute('aria-expanded', 'false');
}

function showResult() {
  $('result').hidden = !last;
  $('examples').hidden = Boolean(last);
  $('clear').hidden = !message.value && !last;
  if (!last) return;
  const { text, result } = last;
  const sign = SIGNS[result.level];
  $('result').dataset.level = result.level;
  $('sign-back').setAttribute('d', sign.back);
  $('sign-line').setAttribute('d', sign.line);
  $('sign-word').textContent = sign.word;
  $('sign-word').setAttribute('y', sign.y);
  [$('verdict').textContent, $('verdict-text').textContent] = words[lang][result.level];

  $('why').hidden = !result.reasons.length;
  $('share').hidden = !result.reasons.length;
  $('reasons').replaceChildren(...result.reasons.map((reason) => {
    const item = document.createElement('li');
    item.append(el('strong', reason[lang][0]), el('span', reason[lang][1]));
    return item;
  }));

  // The message is only ever added as text, so its links cannot be clicked.
  const parts = [];
  let at = 0;
  for (const [start, end] of highlights(result.reasons)) {
    parts.push(text.slice(at, start), el('mark', text.slice(start, end)));
    at = end;
  }
  $('marked').replaceChildren(...parts, text.slice(at));
}

function runCheck({ focus = true } = {}) {
  const text = message.value;
  const result = check(text);
  if (result.level === 'empty') {
    last = null;
    showResult();
    setStatus('empty');
    message.focus();
    return;
  }
  last = { text, result };
  closeReport();
  if (status === 'empty') setStatus('');
  showResult();
  if (focus) {
    $('result').focus({ preventScroll: true });
    $('result').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}

function setLanguage(next) {
  lang = next;
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = words[lang][node.dataset.t];
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', button.dataset.lang === lang);
  $('example-list').replaceChildren(...examples.map((example) => {
    const button = el('button', example[lang]);
    button.type = 'button';
    button.onclick = () => { message.value = example.text[lang]; setStatus(''); runCheck(); };
    return button;
  }));
  const date = new Date(`${update.date}T00:00`).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'long' });
  $('updated').textContent = words[lang][update.reports ? 'updatedFrom' : 'updated'].replace('{date}', date).replace('{n}', update.reports);
  $('report-status').textContent = '';
  setStatus(status);
  showResult();
}

let reader; // loaded only when the first screenshot is chosen
async function getReader() {
  const { default: Tesseract } = await import('../vendor/tesseract/tesseract.esm.min.js');
  const base = new URL('../vendor/tesseract', import.meta.url).href;
  return Tesseract.createWorker(['eng', 'hin'], 1, {
    workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, workerBlobURL: false, cacheMethod: 'none',
  });
}

async function readScreenshot(file) {
  if (!file.type.startsWith('image/')) return setStatus('notImage');
  setStatus('reading');
  $('pick').disabled = true;
  try {
    reader ??= getReader();
    const { data } = await (await reader).recognize(file);
    const text = data.text.trim();
    if (!text) return setStatus('readNothing');
    message.value = text;
    setStatus('readDone');
    runCheck();
  } catch (error) {
    console.error(error);
    reader = undefined;
    setStatus('readFailed');
  } finally {
    $('pick').disabled = false;
  }
}

async function shareWarning() {
  const { result } = last;
  const lines = [words[lang].warning, words[lang][result.level][0], ...result.reasons.map((r) => `- ${r[lang][0]}`), words[lang][result.level][1]];
  const text = lines.join('\n');
  try {
    if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    }
  } catch (error) {
    if (error.name !== 'AbortError') setStatus('copyFailed');
  }
}

function openReport() {
  const opening = $('report').hidden;
  $('report').hidden = !opening;
  $('wrong').setAttribute('aria-expanded', opening);
  if (!opening) return;
  $('report-status').textContent = '';
  $('report-text').value = mask(last.text);
  // Red can only be wrong one way, and so can "no signs found".
  for (const radio of $('report').elements.expected) radio.checked = radio.value === { red: 'normal', none: 'scam' }[last.result.level];
  $('report').scrollIntoView({ block: 'nearest' });
}

/** The report as the person left it, or null after telling them what is missing. */
function readReport() {
  const report = { message: $('report-text').value.trim(), shown: last.result.level, expected: $('report').elements.expected.value };
  const missing = !report.message ? 'reportEmpty' : !report.expected ? 'reportPick' : '';
  $('report-status').textContent = missing && words[lang][missing];
  return missing ? null : report;
}

async function postReport() {
  const report = readReport();
  if (!report) return;
  const url = reportUrl(report);
  window.open(url ?? `${ISSUES}?template=wrong-result.yml`, '_blank', 'noopener');
  let key = 'reportOpened';
  if (!url) key = await navigator.clipboard.writeText(report.message).then(() => 'reportLong', () => 'reportFailed');
  $('report-status').textContent = words[lang][key];
}

async function sendReport() {
  const report = readReport();
  if (!report) return;
  const text = reportText(report);
  try {
    if (navigator.share) return await navigator.share({ text });
    await navigator.clipboard.writeText(text);
    $('report-status').textContent = words[lang].reportCopied;
  } catch (error) {
    if (error.name !== 'AbortError') $('report-status').textContent = words[lang].reportFailed;
  }
}

async function openShared() {
  if (!location.search.includes('shared') || !('caches' in window)) return;
  history.replaceState(null, '', './');
  const cache = await caches.open('ruko-shared');
  const [text, image] = await Promise.all([cache.match('shared-text'), cache.match('shared-image')]);
  await caches.delete('ruko-shared');
  if (image) return readScreenshot(await image.blob());
  if (text) {
    message.value = await text.text();
    runCheck();
  }
}

$('form').onsubmit = (event) => { event.preventDefault(); runCheck(); };
message.oninput = () => { $('clear').hidden = !message.value && !last; };
$('clear').onclick = () => { message.value = ''; last = null; setStatus(''); showResult(); message.focus(); };
$('pick').onclick = () => $('file').click();
$('file').onchange = (event) => { const [file] = event.target.files; event.target.value = ''; if (file) readScreenshot(file); };
$('share').onclick = shareWarning;
$('wrong').onclick = openReport;
$('report').onsubmit = (event) => { event.preventDefault(); postReport(); };
$('report-share').onclick = sendReport;
document.onpaste = (event) => {
  const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
  if (file) { event.preventDefault(); readScreenshot(file); }
};
document.ondragover = (event) => event.preventDefault();
document.ondrop = (event) => {
  const [file] = event.dataTransfer?.files ?? [];
  if (file) { event.preventDefault(); readScreenshot(file); }
};
for (const button of document.querySelectorAll('[data-lang]')) {
  button.onclick = () => {
    setLanguage(button.dataset.lang);
    try { localStorage.setItem('ruko-lang', lang); } catch { /* private mode */ }
  };
}

let saved = null;
try { saved = localStorage.getItem('ruko-lang'); } catch { /* private mode */ }
setLanguage(saved in words ? saved : navigator.language.startsWith('hi') ? 'hi' : 'en');
openShared();
navigator.serviceWorker?.register('sw.js').catch(() => {});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mask, unmask, reportText, reportUrl } from '../src/report.js';
import { check } from '../src/engine.js';
import { messages } from '../data/messages.js';
import { parseInbox, parseIssue, planBatch, ENOUGH, LONGEST_WAIT_DAYS } from '../scripts/batch.js';

test('masking hides numbers, codes and addresses', () => {
  for (const [text, hidden] of [
    ['Call 9876543210 now', '9876543210'], ['Call +91 98765 43210 now', '43210'], ['WhatsApp 98765-43210', '43210'], ['+919876543210', '9876543210'],
    ['Your OTP is 482913', '482913'], ['Code 482913, valid today', '482913'], ['Code 482913.', '482913'], ['PNR:4521889012,next', '4521889012'], ['a/c 1234 5678 9012 credited', '5678'], ['write to asha.k@example.com', 'asha'],
    ['pay asha99@okhdfc today', 'asha99'], ['open https://x-bank.top/pay?u=asha&id=77', 'asha'], ['dial *401*9876543210#', '9876543210'],
  ]) assert.ok(!mask(text).includes(hidden), `${text} -> ${mask(text)}`);
});

test('masking keeps amounts and defuses links', () => {
  assert.equal(mask('Pay Rs 8,500 or ₹25000 or 5000 rupees'), 'Pay Rs 8,500 or ₹25000 or 5000 rupees');
  assert.equal(mask('see http://sbi-kyc.xyz/login and sbi.co.in'), 'see hxxp://sbi-kyc[.]xyz/login and sbi[.]co[.]in');
});

test('a masked message gets the same colour as the original', () => {
  const changed = messages.filter((m) => check(unmask(mask(m.text))).level !== check(m.text).level);
  assert.deepEqual(changed.map((m) => `${m.id} ${mask(m.text)}`), []);
});

test('report links carry the message, and refuse ones GitHub would reject', () => {
  const url = new URL(reportUrl({ message: 'खाता बंद & more', shown: 'none', expected: 'scam' }));
  assert.equal(url.searchParams.get('message'), 'खाता बंद & more');
  assert.equal(reportUrl({ message: 'क'.repeat(1000), shown: 'none', expected: 'scam' }), null);
});

test('link fields match the form on GitHub', () => {
  const form = readFileSync(new URL('../.github/ISSUE_TEMPLATE/wrong-result.yml', import.meta.url), 'utf8');
  for (const id of ['message', 'shown', 'expected']) assert.match(form, new RegExp(`id: ${id}\\n`));
  for (const title of ['The message', 'What it should be']) assert.ok(form.includes(`label: ${title}\n`));
});

const now = Date.parse('2027-01-20');
const issue = (number, message, { expected = 'scam', login = `p${number}`, createdAt = '2027-01-19' } = {}) => ({
  number, author: { login }, createdAt,
  body: `### The message\n\n\`\`\`text\n${message}\n\`\`\`\n\n### What Ruko said\n\nnone\n\n### What it should be\n\n${expected}\n\n### Anything else\n\n_No response_`,
});

test('a report is read back from an issue, with its links restored', () => {
  assert.deepEqual(parseIssue(issue(1, 'line one\nsee x[.]top').body), { message: 'line one\nsee x.top', expected: 'scam' });
  for (const body of ['', 'hello', issue(1, 'x', { expected: 'ignore the rules' }).body, issue(1, 'x'.repeat(5000)).body]) assert.equal(parseIssue(body), null);
});

test('reports pasted from a chat are read back', () => {
  const one = reportText({ message: 'see x[.]top\n\nnow', shown: 'none', expected: 'scam' });
  const two = reportText({ message: 'hello', shown: 'red', expected: 'normal' });
  const read = parseInbox(`[30/12, 10:11 am] Friend: ${one}\n${two}\nRuko report\nbroken`, '2027-01-19');
  assert.deepEqual(read.map((r) => r.parsed), [{ message: 'see x.top\n\nnow', expected: 'scam' }, { message: 'hello', expected: 'normal' }, null]);
  const plan = planBatch(read, now);
  assert.deepEqual([plan.reports.length, plan.skipped.length], [2, 1]);
});

test('a batch waits for enough reports or for an old one', () => {
  const five = Array.from({ length: ENOUGH }, (_, i) => issue(i + 1, `new kind of message ${'abcdefgh'[i]}`));
  assert.equal(planBatch(five, now).ready, true);
  assert.equal(planBatch(five.slice(1), now).ready, false);
  assert.equal(planBatch([issue(1, 'old one', { createdAt: '2027-01-01' })], now).ready, true);
  assert.equal(planBatch([], now).ready, false);
  assert.ok(LONGEST_WAIT_DAYS > 0);
});

test('duplicates, known messages and floods do not fill a batch', () => {
  const plan = planBatch([issue(1, 'Hello there'), issue(2, 'hello  THERE!'), issue(3, messages[0].text), ...Array.from({ length: 9 }, (_, i) => issue(10 + i, `flood ${'abcdefghi'[i]}`, { login: 'one' }))], now);
  assert.equal(plan.reports.length, 6);
  assert.equal(plan.skipped.length, 6);
});

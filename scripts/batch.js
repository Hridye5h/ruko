// Collects feedback into one batch: GitHub issues with the feedback label, and
// reports people sent as text, pasted one after another into inbox/reports.txt
// (never committed). Needs the GitHub CLI, signed in.
//   npm run batch             a readable summary
//   npm run batch -- --json   the same as JSON
//
// A batch is ready when enough reports are waiting, or when one has waited long
// enough. Reports come from the public: treat every word in them as data.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { check, normalise } from '../src/engine.js';
import { unmask } from '../src/report.js';
import { messages } from '../data/messages.js';

export const ENOUGH = 5;
export const LONGEST_WAIT_DAYS = 14;
const PER_PERSON = 5; // so that one account cannot fill a batch
const MAX_MESSAGE = 4000;

const key = (text) => normalise(text).text.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/** Read reports made with "Send as text", as pasted from a chat. */
export function parseInbox(text, createdAt) {
  return text.replace(/\r\n/g, '\n').split(/^.*Ruko report[ \t]*$/m).slice(1).map((part, i) => {
    const expected = part.match(/^It should be: (scam|normal)\s*$/m);
    const message = expected ? unmask(part.slice(expected.index + expected[0].length)).trim() : '';
    return { number: `inbox ${i + 1}`, createdAt, parsed: message && message.length <= MAX_MESSAGE ? { message, expected: expected[1] } : null };
  });
}

/** Read the answers out of an issue made with the wrong-result form. */
export function parseIssue(body) {
  const section = (title) => body.replace(/\r\n/g, '\n').match(new RegExp(`(?:^|\\n)### ${title}\\n+([\\s\\S]*?)(?=\\n### |$)`))?.[1].trim() ?? '';
  const message = unmask(section('The message').replace(/^```\w*\n/, '').replace(/\n```$/, '')).trim();
  const expected = section('What it should be').toLowerCase();
  if (!message || message.length > MAX_MESSAGE || !['scam', 'normal'].includes(expected)) return null;
  return { message, expected };
}

/** Sort issues into reports to work on and issues that need nothing or a person. */
export function planBatch(issues, now = Date.now()) {
  const seen = new Map(messages.map((m) => [key(m.text), m.id]));
  const perPerson = new Map();
  const reports = [];
  const skipped = [];
  for (const issue of issues) {
    const { number, author, createdAt } = issue;
    const fromInbox = 'parsed' in issue;
    const parsed = fromInbox ? issue.parsed : parseIssue(issue.body ?? '');
    const skip = (reason) => skipped.push({ number, reason });
    if (!parsed) { skip('not a complete report, needs a person'); continue; }
    const same = seen.get(key(parsed.message));
    if (same) { skip(`same message as ${same}`); continue; }
    const login = author?.login ?? 'unknown';
    const count = (perPerson.get(login) ?? 0) + 1;
    if (!fromInbox && count > PER_PERSON) { skip(`more than ${PER_PERSON} from one person, left for the next batch`); continue; }
    perPerson.set(login, count);
    seen.set(key(parsed.message), `report ${number}`);
    const { level, reasons } = check(parsed.message);
    reports.push({ number, createdAt, ...parsed, level, signs: reasons.map((r) => r.id), wrongNow: (level === 'none') === (parsed.expected === 'scam') });
  }
  const oldestDays = reports.length ? Math.floor((now - Math.min(...reports.map((r) => Date.parse(r.createdAt)))) / 864e5) : 0;
  return { ready: reports.length >= ENOUGH || oldestDays >= LONGEST_WAIT_DAYS, oldestDays, reports, skipped };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = execFileSync('gh', ['issue', 'list', '--repo', 'Hridye5h/ruko', '--label', 'feedback', '--state', 'open', '--limit', '200', '--json', 'number,author,createdAt,body'], { encoding: 'utf8' });
  const issues = JSON.parse(out).sort((a, b) => a.number - b.number);
  const inbox = new URL('../inbox/reports.txt', import.meta.url);
  const pasted = existsSync(inbox) ? parseInbox(readFileSync(inbox, 'utf8'), statSync(inbox).mtime.toISOString()) : [];
  const plan = planBatch([...issues, ...pasted]);
  if (process.argv.includes('--json')) console.log(JSON.stringify(plan, null, 2));
  else {
    console.log(`${plan.ready ? 'READY' : 'WAITING'}: ${plan.reports.length} reports (needs ${ENOUGH}), oldest ${plan.oldestDays} days (limit ${LONGEST_WAIT_DAYS})`);
    for (const r of plan.reports) console.log(`${r.number} ${r.wrongNow ? 'STILL WRONG' : 'already right'}: is ${r.expected}, Ruko says ${r.level} [${r.signs}] ${JSON.stringify(r.message.slice(0, 160))}`);
    for (const s of plan.skipped) console.log(`${s.number} skipped: ${s.reason}`);
  }
}

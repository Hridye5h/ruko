// Scores the checker. Usage:
//   npm run bench              the labelled set in data/messages.js
//   npm run bench -- --list    also print every mistake
//   npm run bench -- --sms F   also count false alarms on real, normal texts,
//                              where F is the UCI "SMSSpamCollection" file, and
//                              score its prize spam. Only even rows of the spam
//                              were read while writing rules; odd rows were not.
import { readFileSync } from 'node:fs';
import { check } from '../src/engine.js';
import { messages } from '../data/messages.js';

const args = process.argv.slice(2);
const pct = (n, d) => `${n}/${d} (${((100 * n) / d).toFixed(1)}%)`;

for (const split of ['dev', 'holdout']) {
  const set = messages.filter((m) => m.split === split).map((m) => ({ ...m, ...check(m.text) }));
  const scams = set.filter((m) => m.label === 'scam');
  const normal = set.filter((m) => m.label === 'ok');
  console.log(`\n${split}`);
  console.log(`  scams flagged red or yellow   ${pct(scams.filter((m) => m.level !== 'none').length, scams.length)}`);
  console.log(`  scams flagged red             ${pct(scams.filter((m) => m.level === 'red').length, scams.length)}`);
  console.log(`  normal messages flagged       ${pct(normal.filter((m) => m.level !== 'none').length, normal.length)}`);
  if (args.includes('--list')) {
    for (const m of set) {
      if ((m.label === 'scam') !== (m.level !== 'none')) console.log(`  ${m.label === 'scam' ? 'MISSED     ' : 'FALSE ALARM'} ${m.id} [${m.reasons.map((r) => r.id)}] ${m.text}`);
    }
  }
}

const file = args[args.indexOf('--sms') + 1];
if (args.includes('--sms') && file) {
  const ham = readFileSync(file, 'utf8').split('\n').filter((l) => l.startsWith('ham\t')).map((l) => l.slice(4));
  const flagged = ham.map((text) => ({ text, ...check(text) })).filter((m) => m.level !== 'none');
  console.log('\nreal normal texts (UCI SMS Spam Collection, "ham")');
  console.log(`  flagged at all                ${pct(flagged.length, ham.length)}`);
  console.log(`  flagged red                   ${pct(flagged.filter((m) => m.level === 'red').length, ham.length)}`);
  const spam = readFileSync(file, 'utf8').split('\n').filter((l) => l.startsWith('spam\t')).map((l) => l.slice(5));
  const seen = new Set(spam.filter((_, i) => i % 2 === 0));
  const unseen = [...new Set(spam.filter((t, i) => i % 2 === 1 && !seen.has(t)))];
  const prize = unseen.filter((t) => /\b(won|winner|prize|award(ed)?|claim)\b/i.test(t));
  const caught = (list) => pct(list.filter((t) => check(t).level !== 'none').length, list.length);
  console.log('\nreal spam, rows never read while writing rules');
  console.log(`  all spam, mostly adverts      ${caught(unseen)}`);
  console.log(`  fake prize messages           ${caught(prize)}`);
  if (args.includes('--list')) for (const m of flagged.slice(0, 60)) console.log(`  ${m.level} [${m.reasons.map((r) => r.id)}] ${m.text.slice(0, 150)}`);
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, highlights, findLinks, normalise, MAX_LENGTH } from '../src/engine.js';
import { rules, linkRules } from '../src/rules.js';
import { words, examples } from '../src/words.js';
import { messages } from '../data/messages.js';

const ids = (text) => check(text).reasons.map((r) => r.id);

// The benchmark must not quietly get worse.
for (const m of messages) {
  test(`${m.id} ${m.label} ${m.lang} ${m.kind}`, () => {
    const { level, reasons } = check(m.text);
    assert.equal(level !== 'none', m.label === 'scam', `${level} [${reasons.map((r) => r.id)}] ${m.text}`);
  });
}

test('empty input is its own level', () => {
  for (const text of ['', '  \n', null, undefined]) assert.equal(check(text).level, 'empty');
});

test('safety advice is not a warning sign, but a request next to it is', () => {
  assert.equal(check('Never share your OTP with anyone.').level, 'none');
  assert.deepEqual(ids('Do not share this OTP with anyone. Tell me the OTP now.'), ['secret']);
});

test('invisible characters and look-alike letters do not hide words', () => {
  assert.ok(ids('S\u200bhare your OT\u200bP').includes('secret'));
  assert.ok(ids('Shаre your ОТР').includes('secret'));
});

test('real addresses pass and imitations do not', () => {
  for (const link of ['https://www.amazon.in/orders', 'sbi.co.in', 'https://sbi.bank.in/x', 'echallan.parivahan.gov.in', 'asbia.com', 'http://192.168.1.1/']) assert.equal(check(`see ${link}`).level, 'none', link);
  for (const link of ['http://sbi.co.in.pay-now.com', 'sbi-kyc.com', 'https://amazon-offer.co', 'gov.in.echallan.co']) assert.ok(ids(`see ${link}`).includes('link-lookalike'), link);
});

test('an @ in a link reveals the host that really opens', () => {
  const [link] = findLinks('http://amazon.in@evil.example.com/pay');
  assert.equal(link.host, 'evil.example.com');
  assert.equal(check('http://amazon.in@evil.example.com/pay').level, 'red');
});

test('a missing space after a full stop is not a link', () => {
  assert.deepEqual(findLinks(normalise('I paid it. In the end it was fine').text), []);
});

test('highlights point at the original text, in order, without overlaps', () => {
  const text = '🙂 Shаre\u200b your OTP and pay the processing fee now at sbi-kyc.xyz';
  const spans = highlights(check(text).reasons);
  assert.ok(spans.length >= 2);
  let end = 0;
  for (const [a, b] of spans) { assert.ok(a >= end && b > a && b <= text.length); end = b; }
  assert.ok(spans.some(([a, b]) => text.slice(a, b).includes('OTP')));
});

test('long and hostile input stays fast', () => {
  for (const unit of ['pay ', 'a.', 'http://', 'arrest police ', 'send otp ', 'x']) {
    const start = performance.now();
    check(unit.repeat(MAX_LENGTH));
    assert.ok(performance.now() - start < 1500, `${unit} took ${performance.now() - start} ms`);
  }
});

test('every rule and every page string exists in both languages', () => {
  for (const rule of [...rules, ...Object.values(linkRules)]) for (const lang of ['en', 'hi']) assert.equal(rule[lang].filter(Boolean).length, 2);
  assert.deepEqual(Object.keys(words.en).sort(), Object.keys(words.hi).sort());
  assert.equal(new Set(rules.map((r) => r.id)).size, rules.length);
});

test('page examples show what their names promise', () => {
  for (const lang of ['en', 'hi']) assert.deepEqual(examples.map((e) => check(e.text[lang]).level === 'none'), [false, false, true], lang);
});

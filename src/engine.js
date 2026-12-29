// Turns a message into a level and a list of reasons. No network, no storage,
// no dependencies: the same file runs in the browser and in Node.

import { rules, linkRules, brands, cheapEndings, shorteners } from './rules.js';

export const RED = 5;
export const YELLOW = 2;
export const MAX_LENGTH = 20000;

const INVISIBLE = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\ufe00-\ufe0f]/;
// Cyrillic and Greek letters that look like Latin ones, used to dodge filters.
const LOOKALIKES = { т: 't', к: 'k', м: 'm', н: 'h', в: 'b', а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ѕ: 's', ј: 'j', ԁ: 'd', ο: 'o', α: 'a', ν: 'v', ι: 'i' };

/** Clean text for matching, remembering where each character came from. */
export function normalise(original) {
  let text = '';
  const from = [];
  let at = 0;
  for (const char of original) {
    if (!INVISIBLE.test(char)) {
      for (const c of char.normalize('NFKC').toLowerCase()) {
        const mapped = LOOKALIKES[c] ?? (c === '’' ? "'" : c);
        for (let i = 0; i < mapped.length; i++) from.push(at);
        text += mapped;
      }
    }
    at += char.length;
  }
  from.push(original.length);
  return { text, from };
}

const compile = (source) => new RegExp(source.normalize('NFKC'), 'giu');
const compiled = rules.map((rule) => ({
  ...rule,
  any: rule.any.map(compile),
  needs: rule.needs && new RegExp(rule.needs.normalize('NFKC'), 'iu'),
  unless: rule.unless && new RegExp(rule.unless.normalize('NFKC'), 'iu'),
}));

// Sentences that tell the reader NOT to do something are safety advice.
const SAFETY = new RegExp(
  String.raw`\bnever\b|\bbeware\b|\b(?:do|does|will|should) not (?:share|disclose|tell|give|click|install|ask|download|forward|enter)|\b(?:don't|doesn't|won't) (?:share|disclose|tell|give|click|install|ask|download|forward|enter)|\bmat (?:batana|dena|batao)|साझा न|न बताएं|न बताएँ|न दें|कभी नहीं`.normalize('NFKC'), 'iu');

function sentences(text) {
  const out = [];
  const end = /[!?।\n]+|\.(?=\s|$)/g;
  let start = 0;
  for (let m; (m = end.exec(text)); ) {
    // "Rs. 500" and "a.m. today" are not sentence ends.
    if (m[0] === '.' && /\b(?:rs|no|mr|mrs|dr|a\.m|p\.m)$/.test(text.slice(start, m.index))) continue;
    out.push({ start, text: text.slice(start, m.index) });
    start = m.index + m[0].length;
  }
  out.push({ start, text: text.slice(start) });
  return out.filter((s) => s.text.trim());
}

const BARE_ENDINGS = ['com', 'in', 'org', 'net', 'co', 'io', 'app', 'me', 'ly', 'gl', 'gd', 'sbi', 'dev', 'link', 'pe', 'at', 'gy', 'id', ...cheapEndings];
const LINK = new RegExp(
  String.raw`(?:https?:\/\/|www\.)[^\s<>"']+|(?<![\w@.-])(?:[a-z0-9-]+\.)+(?:${BARE_ENDINGS.join('|')})(?![\w-]|\.\w)(?:[/?][^\s<>"']*)?`, 'giu');

/** Find links and the host each one really opens. */
export function findLinks(text) {
  const links = [];
  for (const m of text.matchAll(LINK)) {
    const raw = m[0].replace(/[.,;:!?)\]।]+$/u, '');
    const authority = raw.replace(/^https?:\/\//, '').split(/[/?#\\]/)[0];
    const host = authority.split('@').pop().replace(/:\d+$/, '').replace(/^www\./, '');
    if (host) links.push({ raw, host, disguisedBy: authority.includes('@'), start: m.index, end: m.index + raw.length });
  }
  return links;
}

const belongsTo = (host, domain) => host === domain || host.endsWith(`.${domain}`);
const isOfficialZone = (host) => ['gov.in', 'nic.in', 'bank.in'].some((d) => belongsTo(host, d));

function linkSigns(link, originalSlice) {
  const { host } = link;
  const signs = [];
  const isBareNumber = /^\d+(?:\.\d+){3}$/.test(host) && !/^(?:10|127|192\.168)\./.test(host);
  // Real Hindi addresses stay non-Latin after cleaning; fake "Latin" ones do not.
  const usesFakeLetters = /^[\x00-\x7f]+$/.test(host) && /[^\x00-\x7f]/.test(originalSlice.split('/').slice(0, 3).join('/'));
  if (link.disguisedBy || isBareNumber || usesFakeLetters || /(?:^|\.)xn--/.test(host)) {
    signs.push('link-disguised');
  }
  if (shorteners.includes(host)) signs.push('link-short');
  if (isOfficialZone(host)) return signs;

  const known = Object.values(brands).flat().some((d) => belongsTo(host, d));
  if (!known) {
    // Short names must stand alone ("sbi-kyc"), so "asbia.com" does not match.
    const parts = host.split(/[.-]/);
    const imitates = Object.keys(brands).some((name) => (name.length > 4 ? host.includes(name) : parts.some((p) => p === name || (p.startsWith(name) && /^(?:bank|card|login|kyc|online|pay|india|reward|offer|gift)/.test(p.slice(name.length))))));
    if (imitates) signs.push('link-lookalike');
  }
  if (cheapEndings.includes(host.split('.').pop())) signs.push('link-cheap');
  return signs;
}

/**
 * @param {string} message
 * @returns {{level: 'red'|'yellow'|'none'|'empty', score: number,
 *   reasons: {id: string, weight: number, en: string[], hi: string[], spans: number[][]}[]}}
 *   spans are [start, end] positions in the original message.
 */
export function check(message) {
  const original = String(message ?? '').slice(0, MAX_LENGTH);
  if (!original.trim()) return { level: 'empty', score: 0, reasons: [] };

  const { text, from } = normalise(original);
  const found = new Map();
  const add = (id, rule, start, end) => {
    if (!found.has(id)) found.set(id, { id, weight: rule.weight, en: rule.en, hi: rule.hi, spans: [] });
    // Finish the last word, so a highlight never stops in the middle of one.
    while (/[\p{L}\p{M}\p{N}]/u.test(text[end - 1]) && /[\p{L}\p{M}\p{N}]/u.test(text[end] ?? '')) end++;
    found.get(id).spans.push([from[start], from[end]]);
  };

  for (const sentence of sentences(text)) {
    const isAdvice = SAFETY.test(sentence.text);
    for (const rule of compiled) {
      if (rule.warns && isAdvice) continue;
      if (rule.needs && !rule.needs.test(sentence.text)) continue;
      if (rule.unless?.test(sentence.text)) continue;
      for (const pattern of rule.any) {
        for (const m of sentence.text.matchAll(pattern)) {
          if (m[0]) add(rule.id, rule, sentence.start + m.index, sentence.start + m.index + m[0].length);
        }
      }
    }
  }

  for (const link of findLinks(text)) {
    for (const id of linkSigns(link, original.slice(from[link.start], from[link.end]))) add(id, linkRules[id], link.start, link.end);
  }

  const reasons = [...found.values()].sort((a, b) => b.weight - a.weight);
  const score = reasons.reduce((sum, r) => sum + r.weight, 0);
  return { level: score >= RED ? 'red' : score >= YELLOW ? 'yellow' : 'none', score, reasons };
}

/** Merge every reason's spans into sorted, non-overlapping ranges. */
export function highlights(reasons) {
  const spans = reasons.flatMap((r) => r.spans).sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of spans) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

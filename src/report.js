// Turns a message Ruko got wrong into a report that is safe to post in public.

export const ISSUES = 'https://github.com/Hridye5h/ruko/issues/new';
const MAX_URL = 7000; // GitHub refuses much longer addresses

/**
 * Hide what can be hidden automatically: phone numbers, codes, account numbers,
 * email and UPI addresses. Amounts stay, because they matter to the rules.
 * Names and street addresses cannot be found reliably, so the page also asks
 * the person to read the text before sending it.
 */
export function mask(text) {
  return text
    // Links: drop anything after ? or #, which can identify a person, and stop
    // them from being clickable where the report is posted.
    .replace(/((?:https?:\/\/|www\.)[^\s?#]+)[?#]\S*/gi, '$1')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]')
    .replace(/(?<![\w/.])[\w.+-]{2,}@[a-z]{2,}\b/gi, '[upi id]')
    .replace(/(?:https?:\/\/|www\.)\S+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b(?=\/|\s|$|[,;!?])/gi, (link) => link.replace(/^http/i, 'hxxp').replace(/\./g, '[.]'))
    // Phone numbers, with or without +91, spaces and dashes. The first digit is
    // kept because rules use it to recognise a mobile number.
    .replace(/(?<![\d,.])(?:\+?91[\s-]?)?([6-9])(?:[\s-]?\d){9}(?!\d)/g, '$1XXXXXXXXX')
    // Any other run of 4 or more digits, unless it is an amount: next to a
    // currency, or a round number such as 5000. Codes are almost never round.
    .replace(/((?:rs\.?|inr|₹|\$|£|€|रु\.?)\s?)?(?<![\d,.])(\d(?:[\s-]?\d){3,})(?!,?\d)(\s?(?:rs\b|rupees?|\/-|रुपये|रुपए|lakh|लाख))?/gi,
      (all, before, digits, after) => (before || after || /^\d{2,4}00$/.test(digits) ? all : digits.replace(/\d/g, 'X')));
}

/** Undo the link part of mask(), so a report can be checked again. */
export const unmask = (text) => text.replace(/\bhxxp/gi, 'http').replace(/\[\.\]/g, '.');

/** Plain text for people who report through a chat instead of GitHub. */
export function reportText({ message, shown, expected }) {
  return `Ruko report\nRuko said: ${shown}\nIt should be: ${expected}\n\n${message}`;
}

/** Address of the prefilled GitHub form, or null when the message is too long for one. */
export function reportUrl({ message, shown, expected }) {
  const query = new URLSearchParams({ template: 'wrong-result.yml', message, shown, expected });
  const url = `${ISSUES}?${query}`;
  return url.length <= MAX_URL ? url : null;
}

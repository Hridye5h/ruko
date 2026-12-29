# Contributing

## Send a message Ruko got wrong

Choose **Ruko got this wrong** after a check, or
[open a report](https://github.com/Hridye5h/ruko/issues/new?template=wrong-result.yml).
**Before posting, replace
every name, phone number, account number, address and code** with something like
`98XXXXXX10`. Break any scam link by writing `[.]` for the dots.

## Change a rule

1. Add the message to `data/messages.js` with the split `dev`. Remove personal details.
2. Run `npm test` and see it fail.
3. Add or adjust a rule in `src/rules.js`. Explain it in simple English and Hindi.
4. Add a normal message that uses similar words, to guard against false alarms.
5. Run `npm test` again.

Do not tune rules against the `holdout` messages. They are there to keep the score honest.

## Add a language

Add it to `src/words.js`, and to each rule and link rule in `src/rules.js`, then add a
button in `index.html`. Please have a fluent speaker read it.

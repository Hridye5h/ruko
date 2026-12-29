# Ruko रुको

**Got a strange message? Stop and check it first.**

**[Open Ruko](https://hridye5h.github.io/ruko/)**

Ruko ("stop" in Hindi) checks a suspicious message and shows its warning signs in
plain Hindi or English: fake police calls, blocked accounts, lottery wins, easy
jobs, sure profits, imitation links and more. Paste the text, or give it a
screenshot.

![Ruko showing a red stop sign for a fake bank message, with each warning sign explained](docs/result.png)

- **Private.** The check runs on your device. Messages and screenshots are not uploaded. A message leaves your device only if you choose to report it.
- **Explains itself.** It shows which words are the problem, why, and what to do.
- **Works offline** after the first visit. Screenshot reading works offline once you have used it.
- **Installs on Android**, so you can share a message from another app straight to Ruko.
- **No accounts, ads, tracking or AI service.** Just static files.

Ruko never says a message is safe. It can only say that it found no sign it knows.

> Lost money or shared a code in India? Call **1930** now, then your bank, and
> report it at [cybercrime.gov.in](https://cybercrime.gov.in).

## Run it

You need Node 20 or newer.

```
git clone https://github.com/Hridye5h/ruko.git
cd ruko
npm start
```

Then open <http://localhost:4173>. To host it, serve the folder from any static host over HTTPS.

## How well does it work?

Run `npm run bench` to get these numbers yourself.

| Test | Result |
|---|---|
| Written scams, held out from rule writing (36) | 36 flagged, 30 of them red |
| Written normal messages, held out (24) | 0 flagged |
| Real normal texts, UCI SMS Spam Collection (4,827) | 4 flagged, 1 of them red |
| Real fake-prize texts from the same collection, not read while writing rules (70) | 51 flagged |
| All real spam in those unread rows, mostly adverts (302) | 58 flagged |

Please read these with care:

- **The first two rows are optimistic.** The same author wrote the messages and the
  rules. The held-out messages were written first and not tuned against, but they
  were not unseen. Expect real scams to be missed more often.
- The UCI texts are real, but they are in English and date from the 2000s in the UK and
  Singapore. They say little about false alarms in Hindi or in India today.
- **The biggest gap is a set of recent, real Indian scam messages.** See below.

The UCI collection is by Tiago Almeida and José María Gómez Hidalgo (CC BY 4.0). It is
not included here. [Download it](https://archive.ics.uci.edu/dataset/228/sms+spam+collection)
and run `npm run bench -- --sms path/to/SMSSpamCollection`.

## Help improve it

The most useful thing you can send is **a scam message Ruko missed**, or an honest
one it flagged. After any check, choose **Ruko got this wrong**, or
[open a report](https://github.com/Hridye5h/ruko/issues/new?template=wrong-result.yml).

Reports are handled in batches:

1. A batch is ready when 5 different reports are waiting, or one has waited 14 days.
2. Each report becomes a test message, and the rules are changed until it passes
   without breaking any earlier one.
3. The maintainer reviews the update before it goes live, and the reports it used are closed.

Every batch is listed in [CHANGELOG.md](CHANGELOG.md). To help with rules or add a
language, see [CONTRIBUTING.md](CONTRIBUTING.md).

## How it works

| File | What it does |
|---|---|
| `src/rules.js` | Every warning sign: patterns, weight, and its explanation in both languages |
| `src/engine.js` | Cleans the text, applies the rules, inspects links, adds up the score |
| `src/app.js`, `src/words.js` | The page and its text |
| `sw.js` | Offline use and receiving shared messages |
| `data/messages.js` | The labelled test messages |

Each sign has a weight. A total of 5 or more is red, 2 to 4 is yellow. Sentences that
give safety advice, such as "never share your OTP", are not counted.

## Licence

MIT. Bundled in `vendor/`: [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0)
reads screenshots, and [Mukta](https://github.com/EkType/Mukta) (OFL 1.1) is the typeface.

Ruko is an independent project. It is not run by the government, the police or any bank.

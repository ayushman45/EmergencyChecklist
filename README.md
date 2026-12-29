# Archer Drill

An installable, offline web app for learning the PA-28-181 Archer III emergency procedures.

> Study aid only. In the aircraft, use your current approved checklist.

## What it does

- **Learn**: each checklist one item at a time, then the full card.
- **Test 1, Arrange**: put the items in order.
- **Test 2, Write**: type the items from memory. Marked on key words, not exact sentences.
- **AI marking (optional)**: a small language model (all-MiniLM-L6-v2, 23 MB plus a 14 MB engine) that runs on the
  phone. It reviews written answers the key words miss. Nothing downloads unless the person taps Install.
- **Step order**: steps that may swap are listed in `src/lib/order.ts` with the reason and the basis for each.
  Settings can switch tests to the exact card order.
- **Full mocks**: random emergencies, timed, no marks until the end. Separate Arrange, Written and Voice (beta) mocks.
- **Voice beta**, in the full mock and in every single emergency: Whisper speech to text running on the phone. Download the model once, then it works offline.

Progress is stored on the device only.

## Run it

```bash
npm install
npm run dev      # local development
npm test         # answer-marking tests
npm run build    # output in dist/
```

## Put it on your phone

Import this repo in Netlify; `netlify.toml` already holds the build settings. Open the Netlify address on your phone, then:

- **Android (Chrome)**: tap *Install on this phone* on the home screen of the app.
- **iPhone (Safari)**: Share, then *Add to Home Screen*.

Open it once while online. After that it works without a connection.

## Changing a checklist

All procedures are in `src/lib/checklists.ts`. Each item is:

```ts
['Fuel selector', 'Closed', 'fuel|selector', 'closed|off|shut']
//  item           action    words for item   words for action
```

`|` means either word is accepted; `&` means both are needed. Run `npm test` after editing.
Synonyms, abbreviations and speech mishearings are in `src/lib/match.ts`.

## How written answers are marked

1. **Key words** (`src/lib/match.ts`). A match passes.
2. **Model** (`src/lib/judge.ts`) looks at what is left. It may turn a miss into a pass, shown as `≈`.
3. **Fixed checks** overrule the model: opposites, refusals, numbers and different instructions never pass on its say.

The model is not allowed to mark alone because it scores opposites as near-identical: "vents closed" against
"Vents: Open" gets 0.90 out of 1. If the model is not installed, key words are used.

## Source

Transcribed from the academy card, Issue 01 Rev 00, 01 June 2024. Spelling slips on the card are corrected.

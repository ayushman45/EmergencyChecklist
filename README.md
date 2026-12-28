# Archer Drill

An installable, offline web app for learning the PA-28-181 Archer III emergency procedures.

> Study aid only. In the aircraft, use your current approved checklist.

## What it does

- **Learn**: each checklist one item at a time, then the full card.
- **Test 1, Arrange**: put the items in order.
- **Test 2, Write**: type the items from memory. Marked on key words, not exact sentences.
- **Full mocks**: random emergencies, timed, no marks until the end. Separate Arrange, Written and Voice (beta) mocks.
- **Voice beta**: Whisper speech to text running on the phone. Download the model once, then it works offline.

Progress is stored on the device only.

## Run it

```bash
npm install
npm run dev      # local development
npm test         # answer-marking tests
npm run build    # output in dist/
```

## Put it on your phone

1. In this repo, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Open **Actions > Deploy to GitHub Pages** and tap **Run workflow**.
3. Open https://ayushman45.github.io/EmergencyChecklist/ on your phone, then:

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

## Source

Transcribed from the academy card, Issue 01 Rev 00, 01 June 2024. Spelling slips on the card are corrected.

# Splitzy: expense splitter

Add the people in your group, log who paid for what, and see the smallest set of payments that settles everyone up. Like Splitwise or Tricount, but with no account and no backend: your data stays in your browser (localStorage).

## Features

- Add or remove people (each gets a colour avatar)
- Log expenses: what it was for, amount, date, who paid, and who it's split between (equal split)
- **Who owes who**: the fewest payments needed to settle all debts, with "Mark paid" to record each one
- Per-person balance bars
- History with delete and undo
- EUR, USD or GBP
- Light and dark mode (follows your system until you pick one)
- Example trip to try it out
- Responsive from phone to desktop, keyboard-friendly, honours reduced-motion settings

## Run it

```bash
npm install
npm run dev      # start a dev server at http://localhost:5173
npm test         # run the settle-up math tests
npm run build    # build for production into dist/
```

## Deploy

Every push to `main` builds the app and publishes it to GitHub Pages (`.github/workflows/deploy.yml`). In the repo's **Settings → Pages**, set **Source** to **GitHub Actions**.

## How the math works

All money is stored in whole cents, so there are no rounding errors. When a cost doesn't divide evenly, the leftover cents go to the first people in the split, so the shares always add up to the total. Settle-up matches the person who owes the most with the person who is owed the most, again and again, which needs at most *n − 1* payments for *n* people. See `src/lib/settle.ts`.

## Structure

```
src/
  App.tsx              state, actions, page layout
  components/          PeoplePanel, ExpenseForm, BalancesPanel, ExpenseList, Avatar
  lib/
    settle.ts          balances and settle-up algorithm (+ settle.test.ts)
    format.ts          money and date formatting, amount parsing
    storage.ts         localStorage persistence
    theme.ts           light/dark theme
    people.ts          avatar colours, IDs
    sample.ts          example data
  styles.css           design tokens and all styles
```

Built with React, TypeScript and Vite. Type: Manrope (headings), Inter (text), JetBrains Mono (figures), DM Serif Display (logo only).

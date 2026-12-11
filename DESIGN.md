# Expensive — Design Doc

Expense tracking platform whose goal is not just tracking but **finding savings**.
Core loop: ingest (mostly automated) → normalize → detect patterns → recommend actions.

## Principles

- Zero-friction ingestion. Every expense enters with minimal user effort.
- Deterministic first, AI where determinism fails (merchant cleanup, OCR,
  statement-format fallback, insight narration). LLMs narrate verified math —
  they never compute it.
- Transfers between own accounts are never expenses (no double-counting).
- Multi-currency and multi-region from day one (US + Israel first).

## Stack

- **Client**: React (JS, not TS), Redux Toolkit, React Router, axios,
  SCSS (`src/scss`, `main.scss` imports all, `base/` for vars/mixins).
  Web-first PWA. Recharts for charts.
- **Server**: Express, ES modules (`import`), serves `client/dist` in prod.
- **DB/storage**: Supabase — Postgres + Storage (receipts, statements) +
  Auth + pgvector (merchant-normalization embeddings).
- **Deploy**: backend to Render/AWS, frontend built into `server/public`.

## Accounts & transaction model

`accounts`: `type: credit_card | bank | cash | payment_app`, currency.

**Cash wallet balance** — every user has a cash account. Wallet balance =
Σ transfers in (ATM withdrawals, cash received) − Σ cash expenses out.
Balance carries across months — a withdrawal is not bound to the month it
happened in. On each new withdrawal, if `untracked_balance > threshold`
→ nudge to log expenses or "write off remainder" as an untracked-cash
expense. Untracked balance is first-class data (shown on dashboard,
feeds the cash-leakage insight), never silently fudged.

`transactions`:
- `amount_original` + `currency` + `amount_base` (converted at txn-date rate)
- `kind: expense | income | transfer`
- `counterparty_account_id` — set for transfers
- `merchant_raw`, `merchant_clean`, `category_id`
- `source: card_statement | bank_statement | receipt | manual | plaid`
- `installment_current`, `installment_total` — Israeli תשלומים support
- `dedup_hash` — hash(account, date, amount, merchant) to dedupe across sources
- `receipt_id?`

Supporting tables: `categories` (hierarchical), `recurring_items`
(cadence, expected amount, price history), `receipts` (image, OCR status,
parsed JSON), `imports`, `budgets`, `insights` (status: new/seen/acted/dismissed),
`merchants` (normalized name + embedding + learned category rules),
`exchange_rates`.

## Ingestion sources (priority)

1. **Credit card statements** (primary detail) — Isracard/Max/Cal (IL),
   Amex/Chase/etc (US). XLSX/CSV/PDF.
2. **Receipts** — cash spend detail + line items. Vision OCR (GPT-4o-mini /
   Claude vision) → structured JSON.
3. **Bank statements** — income, direct debits (הוראת קבע), transfers,
   and reconciliation coverage checks. Coarse, monthly cadence.
4. **Manual quick entry** — cash w/o receipt, Bit/PayBox (<10 sec).
5. **Future**: Plaid (US), israeli-bank-scrapers (IL), email receipt
   forwarding to a unique per-user address.

## Ingestion pipeline (source-agnostic)

```
source → adapter → NormalizedTransaction[]
       → dedup (dedup_hash)
       → merchant normalize (dict → fuzzy → pgvector nearest → LLM, cache)
       → categorize (merchant rules → user rules → LLM fallback)
       → transactions table → insight engine trigger
```

Statement parsing = **parser registry**: detect file signature → header
fingerprint → per-issuer parser → generic column-mapper UI → AI fallback.

Built so far:
- **Max XLSX** (`adapters/max.js`) — multi-sheet, exact Hebrew columns,
  installments (תשלום N מתוך M) + הוראת קבע flags from notes, charged vs
  original currency amounts, per-card last4, Max category → ours mapping
- **Isracard PDF** (`adapters/isracardPdf.js`) — text-layer parsing of the
  flattened RTL layout; foreign + shekel sections, ATM fees as separate
  expense rows; USD/EUR original amounts + ILS charged
- **Generic** (`adapters/columnMap.js`) — heuristic CSV/XLSX column mapping

Signed amounts: refunds are negative expenses, never income.
ATM-fee / conversion-fee handling noted per format.

## Insight engine

Deterministic detectors (SQL/JS) → `InsightCandidate` rows with real numbers
+ evidence transaction IDs → optional AI pass ranks + narrates into cards.

**Deterministic detectors:**
- Recurring/subscription detection (merchant periodicity + amount tolerance)
- Price creep (same recurring merchant, amount increased)
- Duplicate subscriptions (overlapping category clusters)
- Small-transaction leakage ("$X across N transactions under $10")
- Fee detection (bank fees, ATM, FX, late fees)
- Merchant concentration, annualized projections
- Budget variance + 3-mo trend per category
- Weekend/weekday splits
- **Reconciliation coverage** — bank card-payment lump vs sum of tracked
  card charges → "missing data" warning (accuracy mechanism)
- **Cash leakage** — rolling untracked cash balance; "₪X of ATM
  withdrawals unaccounted for"
- Unused-subscription flagging (surface + user confirms)

**AI usage:**
- Merchant normalization (cached via pgvector embeddings)
- Category inference for unknown merchants
- Unknown statement-format parsing fallback
- Receipt line-item extraction
- Insight ranking + narrative ("cut these 3 → save $2,140/yr")
- Optional chat (LLM generates constrained query, we execute — never math)

## Design system & UX

Intent: **calm financial clarity**. The product finds savings — the UI
should feel like gain/progress, not guilt-tracking. Numbers-first, airy,
every screen answers "what should I do with this?" and gives an action.

**SCSS structure** (`client/src/scss/`):
```
main.scss            — imports everything
base/_vars.scss      — tokens below
base/_mixins.scss    — media queries, truncate, focus-ring, card
base/_functions.scss
base/_reset.scss, base/_typography.scss
components/_*.scss   — one file per component
screens/_*.scss      — one file per screen
```

**Tokens** (`_vars.scss`):
- Semantic color *roles*, not raw colors: `surface-1/2/3`, `ink-1/2/3`,
  `accent`, `positive` (income + savings — green), `negative` (over-budget/
  alerts only — used sparingly), `warning`, `info`
- Category palette: ~12 distinct hues (categories, charts, chips)
- 4px spacing scale, radii, 2 shadow levels, type scale

**Money conventions:**
- `font-variant-numeric: tabular-nums` everywhere money shows
- Expenses = neutral ink (default state), income/savings = `positive` with
  `+`, red reserved for over-budget/warnings
- `Intl.NumberFormat` locale + currency aware (₪/$)

**Layout & nav:**
- Mobile-first PWA. Bottom tab bar: Dashboard, Transactions, Recurring,
  Insights + prominent center **quick-add** button. Desktop: same items
  in a left sidebar. Capture is always one tap away.
- Quick-add sheet: 3 tiles — receipt photo, cash, manual.

**Signature flows:**
- Onboarding: upload card statement → progress animation → reveal screen
  ("N transactions, M subscriptions, ₪X/mo commitments") → done. First
  insight <60s.
- Quick-add cash: big numpad → category chips (recent first) → done.
  ≤3 taps.
- Receipt: snap/upload → processing → confirm parsed fields (editable) →
  done.
- Insight card: finding headline → estimated annual savings → expandable
  evidence (the actual transactions) → actions: Done / Remind me /
  Dismiss. "Acted" feeds a cumulative savings counter (gamification).
- Coverage meter per card account ("92% of May tracked") — trust surface.

**Empty states always teach** — every empty screen explains what to do
next, never just "no data."

**RTL:** design tokens + logical CSS properties where possible so Hebrew
layout is a config flip later, not a rewrite.

## Screens

- Onboarding → upload statement → instant "here's what we found" (<60s to first insight)
- Dashboard — MTD spend vs budget, top categories, new insight cards,
  untracked-cash indicator
- Transactions — filterable feed, inline category fix that learns rules
- Subscriptions — all recurring, monthly total, next-charge, price history
- Import center — uploads, sources, coverage status
- Insights — recommendation cards w/ estimated annual savings + actions
- Budgets — suggested from history
- Receipt capture — file upload / mobile camera (PWA)

## MVP

1. Auth (Supabase) + onboarding w/ card-statement upload
2. Parser registry: one Israeli card XLSX + one US card CSV + column-mapper
3. Dedup → normalize → categorize → transactions feed
4. Recurring detection + Subscriptions screen
5. Dashboard + 4–5 deterministic insights
6. Receipt OCR (stretch)
7. Bank-statement import (income/debits/reconciliation)

## Open questions

- Installment handling in cash-flow vs purchase views — decided: store both
  counts; cash-flow = what hits monthly, insights know it's one purchase.
- Bit/PayBox parsing from statements vs manual — start manual.
- LLM provider choice deferred (abstraction layer either way).

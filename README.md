# Expensive

Expense tracking that finds savings. Ingest card/bank statements, receipts, and
cash spends → normalized transactions → deterministic insights + AI-assisted
recommendations.

See `DESIGN.md` for architecture and product decisions.

## Layout

- `client/` — React PWA (Vite, Redux Toolkit, React Router, SCSS, axios)
- `server/` — Express API (ES modules), Supabase (Postgres + Auth + Storage)
- `samples/` — local statement files for parser development (gitignored)

## Setup

```bash
npm install

# server/.env — never commit
cp server/.env.example server/.env   # fill in real values

npm run migrate      # create schema + seed categories in Supabase
npm run dev          # client :5173, server :4000
```

## Deploy

```bash
npm run build:deploy   # builds client into server/public/
npm start              # server serves API + static client
```

# ArunTech — Full Application Backup (2026-12-24)

This ZIP is a complete snapshot of the ArunTech application exactly as it
stands today, including every correction and change made up to now
(Tank RLA, Piping UT, Borescope/VBT, RFET, ECT and all other report modules,
all tables, calculations, uploads, certificates and database data).

## Contents

- `ArunTech_2/` — the complete application:
  - `src/` (all components, pages, routes, API endpoints, libs)
  - `prisma/` (schema.prisma + migrations/ SQL files)
  - `db/custom.db` (consistent SQLite snapshot of ALL live report data,
    taken with the sqlite online-backup API — the live database was never
    modified), plus `db/backups/`, `db/approved-pdfs/` and the older
    `db/custom.db.before_reportType.bak`
  - `storage/` (uploaded photos, certificates, drawings, logos, PDFs,
    tank-rla files — 51 MB of real data)
  - `public/`, `assets/`, `docs/`, `scripts/`, `examples/`, `mini-services/`
  - every config file: `package.json`, `package-lock.json`, `bun.lock`,
    `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`,
    `eslint.config.mjs`, `components.json`, `tsconfig.json`, `Caddyfile`,
    `README.md`, `FILE_INVENTORY.txt`, `.gitignore`, `.env.example`
  - hidden files are preserved (nothing renamed or reorganised)
- `reference-uploads/` — the client reference documents (schedule charts,
  roof table sample, piping UT sample) supplied during development
- `env-and-deployment/` — this README

## Environment variables you must configure after extracting

Copy `.env.example` to `.env` inside `ArunTech_2/` and set:

- `DATABASE_URL` (required) — e.g. `file:../db/custom.db`
  (Prisma resolves `file:` URLs relative to `prisma/schema.prisma`;
  use an absolute path if you prefer). The shipped `db/custom.db` contains
  all existing report data.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI`
  (optional — only for Google sign-in; email/password works without them).

No real secrets, keys or credentials are included in this ZIP — the app's
configuration uses only the placeholders in `.env.example`.

## Excluded from this ZIP (and why)

- `node_modules/` (≈961 MB) — reinstallable: `npm install` (package-lock.json
  and bun.lock are included, so versions are pinned exactly).
- `.next/` (≈546 MB) — Next.js dev/build cache, regenerated automatically.
- `.git/` (≈967 MB at the workspace root) — the repository history exceeds
  GitHub's size limits (files >100 MB are rejected); run `git init` in the
  extracted `ArunTech_2/` folder and make a fresh initial commit to push to
  GitHub.
- `dev.log`, `*.tsbuildinfo` — runtime/build artifacts.
- The workspace `ArunTech_export_staging/` folder — a stale snapshot from an
  earlier export attempt, superseded by this backup.
- The workspace-level `download/`, `skills/`, `scripts/` folders — agent
  workspace tooling and generated deliverables, not part of the application
  (the app's own `ArunTech_2/scripts/` IS included).

## How to run after extraction

    cd ArunTech_2
    cp .env.example .env      # then set DATABASE_URL
    npm install
    npx prisma generate
    npm run dev               # http://localhost:3000

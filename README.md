# PointsTable — Esports Match Result Processor

Production-quality **Match Result Processor** module for multi-tenant esports tournaments. Organizers upload slot allocations, player attendance sheets, and match result screenshots, reconcile player identities with human-in-the-loop review, and publish immutable, deterministically scored match leaderboards and overall tournament standings.

## Stack & Architecture

- **Frontend / App Router**: Next.js 15, React 19, TypeScript, Tailwind CSS (dark navy control-room theme: `#090B12`, `#111722`, `#398BFF`)
- **Deterministic Backend Engines** (`src/lib/engine/`):
  - `normalize.ts` — IGN / team normalization, clan-tag stripping, Levenshtein similarity
  - `validators.ts` — Slot allocation, dynamic-roster attendance, and publish-blocking checks
  - `reconciliation.ts` — Exact, case-insensitive, alias, fuzzy-suggested (never silently auto-accepted), duplicate, conflict, and missing-data resolution
  - `scoring.ts` — Backend placement points, finish points, tiebreaker sorting, and overall tournament standings aggregation
- **File Parsing & Honest OCR Adapters** (`src/lib/extraction/`):
  - `spreadsheet-parser.ts` — Real XLSX / CSV / uncompressed PDF-text parser
  - `ocr-adapter.ts` — Supports `GEMINI_API_KEY` or `OPENAI_API_KEY`; when unconfigured, reports `needs_provider` honestly without fabricating stats
- **Local Demo Store + Private Storage** (`src/lib/db/store.ts`):
  - JSON persistence in `.data/pointstable.json`
  - Private uploads in `.data/uploads/` with SHA-256 deduplication and authorized route `/api/uploads/[uploadId]`
- **Production PostgreSQL / Supabase Migration**:
  - `supabase/migrations/0001_match_result_processor.sql` — Normalized schema for `match_uploads`, `slot_allocations`, `attendance_records`, `extracted_results`, `player_match_mappings`, `player_match_stats`, `team_match_results`, `match_approvals`, `match_revisions`, plus multi-tenant org/tournament/match/alias tables, indexes, `security_invoker = true` standings view, private Storage bucket, and strict RLS policies.

## Quick Start

```bash
npm install
npm run generate:samples   # generates CSV/XLSX sample files in ./samples
npm run test:engine        # runs deterministic engine unit tests
npm run dev                # starts Next.js dev server at http://localhost:3000
```

## Optional Environment Variables (`.env.example`)

- `GEMINI_API_KEY` or `OPENAI_API_KEY` — Enables automated screenshot OCR extraction in Step 3.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — For connecting to your Supabase/PostgreSQL project after applying `supabase/migrations/0001_match_result_processor.sql`.

## 10-Step Acceptance Test Walkthrough

1. Open `/` and either inspect **Match 3 — Sanhok Day 2** (pre-loaded demo showing every reconciliation case) or click **New Match**.
2. **Step 1 (Slot Allocation)**: Upload `samples/sample-slot-allocation.xlsx` (or `.csv`), review validation badges, edit if needed, and save.
3. **Step 2 (Player Attendance)**: Upload `samples/sample-attendance.xlsx` (or `.csv`). Note dynamic roster sizes (2, 3, 4, and 5-player teams with substitutes).
4. **Step 3 (Match Result Upload)**: Upload one or more PNG/JPG/WebP screenshots. Without an OCR API key, files are safely preserved in private storage and honest mode is displayed. Use **Load Labeled Demo Fixture** or manual entry to populate rows (leaving Eliminations blank stores `NULL`, distinct from `0`).
5. **Step 4 (AI Reconciliation Control Room)**: Review exact, case-insensitive, alias, fuzzy suggested, unmatched, duplicate, and missing-data rows. Confirm/reject/map each blocking item (optionally saving aliases).
6. **Step 5 (Final Review & Publish)**: Edit team placements if needed, inspect the recalculated table and audit history, and click **Approve & Publish** (blocked until zero blocking issues remain).
7. Open `/matches/[matchId]` for the verified match leaderboard and `/standings` to verify Overall Tournament Standings updated immediately.

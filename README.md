# bkmark:finances

> A clearer view of your money. Track spending, income, cards, and monthly habits in one calm workspace.

![bkmark:finances dashboard](.github/images/app-dashboard.png)

## Why bkmark:finances

Most personal finance tools sit at one of two extremes: fragile spreadsheets that demand constant maintenance, or noisy apps crowded with ads, upsells, and cluttered dashboards.

**bkmark:finances** is designed as a calm, distraction-free workspace for intentional money management. It focuses on what actually matters month to month—cash flow, card bills, spending habits, and dedicated reserves—while keeping access private and frictionless with passwordless sign-in and light/dark themes.

## Core Capabilities

- **Cash Flow & Monthly Pulse** — Monitor total income, expenses, and net balance at a glance, with month-over-month comparisons and a 12-month cash flow view.
- **Credit Cards & Billing Cycles** — Manage multiple cards with custom closing and due dates, automatically rolling post-closing purchases into the next statement.
- **Vaults (Dedicated Reserves)** — Keep savings goals and emergency reserves separate from your day-to-day account balance, with target tracking and dedicated deposit/withdrawal history.
- **Categories & Spending Insights** — Organize income and expenses into custom categories, compare payment methods, and explore category reports to spot habits early.
- **Unified Transaction History** — Review activity across accounts and cards in a single ledger with fast period and type filtering.

## Commercial & Product Vision

### Positioning
A refined, ad-free personal finance workspace built for clarity, speed, and privacy. Rather than trying to be a bank or an investment broker, **bkmark:finances** serves as the single source of truth for day-to-day financial awareness and monthly planning.

### Target Audience
Professionals, freelancers, and households who juggle multiple payment methods, credit card billing cycles, and savings goals—and want a clean, reliable alternative to spreadsheets and noisy finance aggregators.

### Growth & Monetization Potential
The product is structured to evolve naturally into a sustainable SaaS offering without compromising its calm experience:
- **Personal & Household Tiers** — Individual workspaces alongside shared household finance management.
- **Planning & Automation** — Recurring transactions, bill reminders, cash flow forecasting, and smart statement imports.
- **Global Readiness** — Multi-currency support and tailored financial insights while keeping the core experience focused and privacy-first.

## Tech stack

- **Framework**: Next.js 16 (App Router, React 19)
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4
- **UI**: Base UI (`@base-ui/react`), shadcn, Lucide icons, and Recharts
- **Data layer**:
  - PostgreSQL with **Drizzle ORM** and `drizzle-kit` migrations
  - `postgres` driver for direct database connectivity
- **State, validation & utilities**: `nuqs` for URL search state, Zod for schema validation, `next-themes` for light/dark themes, and Biome for linting and formatting

## Project structure (high level)

- `src/app/(app)` & `src/app/(auth)`: Main application routes (dashboard, transactions, cards, categories, reports, vaults, settings) and passwordless login.
- `src/components`: Shared UI primitives (`ui/`), app shell, and feature components (`finance/`, `vaults/`).
- `src/modules`: Domain services for `finance` and `identity`.
- `src/db`: Drizzle schema and PostgreSQL client setup.
- `src/platform`: Infrastructure boundaries for authentication (`platform/auth`) and database access (`platform/db`).
- `src/lib`: Server actions (`lib/actions`), data access helpers (`lib/data`), Zod validation (`lib/validation`), and shared utilities.

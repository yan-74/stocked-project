# Stocked-POC

**Team: Artem Brandt, Antoine Labbe, Riad Maaji, and Yan Chi Ng**

## Project Summary

Stocked is a real-time practice trading platform that provides backtrading courses using old stock data and real-time data. The real uniqueness to this platform is the free courses provided by Stocked Incorporated backed by real historical information allowing users to deepen their understanding of the stock market and how it fluctuates.

## Development Deployment

- Dev URL: [https://stocked-dev-ducsbjbqf9h7d7hw.eastus-01.azurewebsites.net/](https://stocked-dev-ducsbjbqf9h7d7hw.eastus-01.azurewebsites.net/)

## Project Setup

First, clone this git repository using HTTPS/SSH.

### 1. Client Setup

```bash
cd client
npm install
```

Create a `.env` file in `/client` following the `.env.example`.

### 2. Server Setup

```bash
cd server
npm install
```

Create a `.env` file in `/server` following the `.env.example`.

### 3. Supabase Setup

- Create a Supabase account if you don't have one and login
- Create an Organization, then create a new project for your own Postgres database
- Click the Connect button at the top -> API Keys
- Copy the **Project URL** and **Anon Key** into your `.env` file in `/client`
- Copy the **Project URL**, **Anon Key**, and **Service Role Key** into your `.env` file in `/server`
- Apply SQL migrations in `supabase/migrations/` (including `009_courses.sql` and `011_comments_lesson_scope.sql`) before running lesson comments locally

### 4. Finnhub Setup

- Create a Finnhub account on [finnhub.io](https://finnhub.io) if you don't have one and login
- Copy your free API key and put it in your `.env` file in `/server`
- Optional: set `EDUCATIONAL_STOCK_SYMBOLS` in `/server/.env` as a comma-separated list.
  - Example: `EDUCATIONAL_STOCK_SYMBOLS=SPY,AAPL,MSFT,NVDA,GOOGL`
  - The server always uses exactly 5 symbols: custom symbols first, then defaults as fallback.

### To run the app in development

In two separate terminals:

```bash
# Terminal 1 — Start the server (port 3000)
cd server
npm run dev
```

```bash
# Terminal 2 — Start the client (port 5173)
cd client
npm run dev
```

The client will be available at `http://localhost:5173` and the API server at `http://localhost:3000`.

### Running Tests

Backend tests:

```bash
cd server
npm test
```

Frontend tests:

```bash
cd client
npm test
```

Frontend lint:

```bash
cd client
npm run lint
```

## CI Checks

GitLab CI currently validates:

- `lint-client` -> runs `cd client && npm run lint`
- `test-server` -> runs `cd server && NODE_ENV=test npm run test`
- `test-client` -> runs `cd client && npm run test`

## Stock Quote API 

The backend now supports both single and batch quote access:

- `GET /api/stock/:symbol` -> single Finnhub quote (legacy route)
- `GET /api/stocks/quotes` -> batch quotes for the configured educational top 5 symbols
- `GET /api/stocks/quote/:symbol` -> convenience single-symbol read from the shared batch cache

Batch response includes cache metadata:

- `symbols`: active top-5 symbols used by the batch route
- `quotes`: map keyed by symbol, with Finnhub fields (`c`, `d`, `dp`, `h`, `l`, `o`, `pc`, `t`)
- `history`: shared rolling chart points by symbol (`{ time, value }`)
- `isStale`: `true` when stale cached quotes were reused because live refresh failed
- `cachedAt`: cache creation timestamp (ms)
- `expiresAt`: cache expiry timestamp (ms)

## Lesson Comments API

Comments are lesson-scoped (not global across all lessons).

- `GET /api/comments?lessonId=:lessonId` -> returns comments for one lesson, newest first
- `POST /api/comments` -> creates a comment for one lesson
  - Required body fields: `lessonId`, `username`, `comment`
  - Optional body field: `user_id`
- If `lessonId` is missing, the API returns `400`

Database contract:

- `comments.lesson_id` is required (`NOT NULL`)
- `comments.lesson_id` references `lessons.id` (`ON DELETE CASCADE`)
- Indexed by `(lesson_id, created_at DESC)` for lesson feed reads

## Shared Cache Runtime Notes

- The server warms stock data cache on startup and refreshes it every 5 minutes in the background.
- Stale-safe fallback is enabled: if Finnhub refresh fails, the API can serve last known cached data with `isStale: true`.
- For the current single-instance deployment plan, keep one app instance for consistent in-memory cache behavior.
- On Azure App Service, enable **Always On** so periodic cache refresh continues even when traffic is low.
- If you scale to multiple instances later, move cache state to a shared store (for example Redis) to keep chart data consistent across instances.

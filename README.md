# Stocked-POC

**Team: Artem Brandt, Antoine Labbe, Riad Maaji, and Yan Chi Ng**

## Project Summary

Stocked is a real-time practice trading platform that provides backtrading courses using old stock data and real-time data. The real uniqueness to this platform is the free courses provided by Stocked Incorporated backed by real historical information allowing users to deepen their understanding of the stock market and how it fluctuates.

## Deployment

### Development
- Dev URL: [https://stocked-dev-ducsbjbqf9h7d7hw.eastus-01.azurewebsites.net/](https://stocked-dev-ducsbjbqf9h7d7hw.eastus-01.azurewebsites.net/)

### Production
- Prod URL: [https://stocked-production-d6hfhqduhmfmcbhg.eastus-01.azurewebsites.net/](https://stocked-production-d6hfhqduhmfmcbhg.eastus-01.azurewebsites.net/)

### Health Check Monitoring

To ensure product stability, we have integrated a diagnostic monitoring service. We evaluated different downtime monitoring systems and chose **UptimeRobot**.

**Reasoning for choosing UptimeRobot:**
- **Ease of Use:** It is incredibly simple and quick to configure, providing instant email alerts out-of-the-box when the service goes down.
- **Free Tier:** It offers a generous free tier with 5-minute interval checks, which perfectly suits the requirements of our Proof of Concept without adding extra costs.
- **Reliability:** It is an industry standard, proven tool for simple ping-based and HTTP endpoint health checks.

**Live Status Page:**
You can view the real-time uptime status for both Production and Development environments here:
[https://stats.uptimerobot.com/fEbWCM8cbL](https://stats.uptimerobot.com/fEbWCM8cbL)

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
- Apply SQL migrations in `supabase/migrations/` sequentially (001 through 018) before running the app locally
  - Key migrations include: profiles, badges, avatars, comments, balance, portfolios, transactions, courses, progress, watchlist, streak activity

### 4. Finnhub Setup

- Create a Finnhub account on [finnhub.io](https://finnhub.io) if you don't have one and login
- Copy your free API key and put it in your `.env` file in `/server`
- Optional: set `EDUCATIONAL_STOCK_SYMBOLS` in `/server/.env` as a comma-separated list.
  - Example: `EDUCATIONAL_STOCK_SYMBOLS=SPY,AAPL,MSFT,NVDA,GOOGL`
  - The server always uses exactly 5 symbols: custom symbols first, then defaults as fallback.

### 5. Google OAuth Setup (Optional but Recommended)

**Why:** Supabase has a strict rate limit of 2 emails per hour for registration/password resets. Google OAuth bypasses this entirely.

For detailed setup instructions, see [GOOGLE_OAUTH_SETUP.md](GOOGLE_OAUTH_SETUP.md).

**Quick steps:**
1. Create a Google Cloud project
2. Configure OAuth consent screen
3. Create OAuth 2.0 Client ID
4. Add credentials to Supabase Dashboard (Authentication → Providers → Google)
5. No additional environment variables needed for the client

Once configured, users can sign up/login with Google instantly without email verification.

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

## Authentication & Security

### JWT Token Verification

All protected routes now use the `ensureAuth` middleware that verifies Supabase JWT tokens on every request:

- **Location:** `server/middleware/ensure-auth.mjs`
- **How it works:** Validates the `Authorization: Bearer <token>` header using Supabase's `auth.getUser()`
- **Security:** Server fetches user data from the verified token (no client input trusted)
- **Protected routes:** transactions, user-info, progress, comments (POST), watchlist, badges, create-course

### OAuth Authentication

- Supports **email/password** registration and login
- Supports **Google OAuth** for instant signup (bypasses email verification)
- Session management handled by Supabase Auth SDK
- Auth context provided via `AuthContext.jsx` for client-side protected routes

### Username Validation

- Client-side profanity filtering using `bad-words` library
- Validates length (3-20 characters) and character restrictions
- Checks for obfuscated profanity patterns
- **Location:** `client/src/auth/usernameValidator.js`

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

## API Endpoints Summary

### Authentication
- `POST /api/auth/verify` - Verify JWT token and return user info

### User Management
- `GET /api/user-info/balance` - Get user balance (protected)
- `GET /api/user-info/shares` - Get user's stock holdings (protected)
- `GET /api/user-info/net-worth` - Calculate net worth (protected)

### Comments
- `GET /api/comments?lessonId=:lessonId` - Get comments for a lesson
- `POST /api/comments` - Create a comment (protected, requires `lessonId`, `comment`)
- Comments are lesson-scoped (not global)
- Supports nested comments via `parent_id` field

### Trading & Portfolio
- `POST /api/transactions/buy` - Buy stock shares (protected)
- `POST /api/transactions/sell` - Sell stock shares (protected)
- `GET /api/transactions/history` - Get transaction history (protected)

### Watchlist
- `GET /api/watchlist` - Get user's watchlist (protected)
- `POST /api/watchlist` - Add stock to watchlist (protected)
- `DELETE /api/watchlist/:symbol` - Remove stock from watchlist (protected)

### Course & Progress
- `GET /api/courses` - Get all courses
- `GET /api/courses/:id` - Get specific course with lessons
- `POST /api/progress/complete-lesson` - Mark lesson as visited (protected)
- `GET /api/progress/course/:courseId` - Get course progress (protected)

### Badges
- `POST /api/badges/award` - Check and award badges based on progress (protected)
- **Badge tiers:** start (default), bronze (complete course 1), silver (complete course 2)

### Course Authoring
- `GET /api/create-course` - Get all courses created by user (protected)
- `POST /api/create-course` - Create a new course (protected)

### Questions (Quiz)
- `POST /api/question/check-answer` - Validate quiz answer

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
- `comments.parent_id` supports nested/threaded comments (optional)
- Indexed by `(lesson_id, created_at DESC)` for lesson feed reads

## Key Features

### 🏆 Badge System
- Progressive achievement system with tiers: start, bronze, silver (gold, platinum, diamond, ruby planned)
- Badges awarded automatically based on course completion
- **Bronze:** Complete Course 1 (Stock Market Fundamentals)
- **Silver:** Complete Course 2 (Liquidity Foundations)
- Real-time badge notifications with celebratory UI
- Badge display on user profile page

### 🔥 Streak Tracking
- Daily activity tracking for login, lesson completion, and trades
- Persistent streak counter displayed in header
- UTC-based date tracking for consistency
- Activity types: `login`, `lesson`, `trade`
- **Location:** `server/services/streak.mjs`

### 📊 Watchlist Feature
- Personal stock watchlist for quick access
- Add/remove stocks with one click
- Filter sidebar view to show only watchlisted stocks
- Persisted per user in database

### 💼 Portfolio Management
- Virtual trading with practice money
- Buy/sell stock shares
- Real-time portfolio valuation
- Transaction history tracking
- Net worth calculation

### 📚 Course Authoring (Beta)
- Teachers/admins can create custom courses
- Course creation UI with title, description, difficulty
- Foundation for user-generated educational content
- **Location:** `client/src/components/pages/CreateCourse.jsx`

### 🔒 Security Features
- JWT token verification on all protected routes
- Server-side username fetching (no client input trusted)
- Profanity filtering for usernames
- Row Level Security (RLS) policies on all database tables
- CORS protection
- Supabase Auth session management

### 🎨 UI/UX Enhancements
- Dark theme throughout
- Badge notification animations
- Nested comment threads
- Password strength indicators
- Google OAuth one-click login
- Error handling with user-friendly messages

## Shared Cache Runtime Notes

- The server warms stock data cache on startup and refreshes it every 5 minutes in the background.
- Stale-safe fallback is enabled: if Finnhub refresh fails, the API can serve last known cached data with `isStale: true`.
- For the current single-instance deployment plan, keep one app instance for consistent in-memory cache behavior.
- On Azure App Service, enable **Always On** so periodic cache refresh continues even when traffic is low.
- If you scale to multiple instances later, move cache state to a shared store (for example Redis) to keep chart data consistent across instances.

## Key Dependencies

### Server
- **express** (^5.2.1) - Web framework
- **@supabase/supabase-js** (^2.93.3) - Database, auth, and storage client
- **cors** (^2.8.6) - Cross-origin resource sharing
- **dotenv** (^17.3.1) - Environment variable management
- **node-cache** (^5.1.2) - In-memory caching for stock data

### Client
- **react** (^19.2.0) - UI framework
- **react-router-dom** (^7.13.0) - Client-side routing
- **@supabase/supabase-js** (^2.93.3) - Supabase client SDK
- **lightweight-charts** (^5.1.0) - Stock chart visualization
- **bad-words** (^4.0.0) - Profanity filtering for usernames
- **html-react-parser** (^5.2.17) - HTML parsing for rich content
- **prop-types** (^15.8.1) - Runtime type checking

### Dev Dependencies
- **Testing:** mocha, chai, vitest, @testing-library/react, supertest, sinon
- **Linting:** eslint with React plugins
- **Build:** vite, nodemon, cross-env

## Project Structure

```
stocked-project/
├── client/                   # React frontend
│   ├── src/
│   │   ├── auth/            # Auth context, hooks, validators
│   │   ├── components/      # Reusable components and pages
│   │   │   ├── pages/       # Dashboard, Courses, Portfolio, Sandbox, Profile
│   │   │   └── Visualizers/ # Stock charts
│   │   ├── context/         # React contexts (StockData, Badge)
│   │   └── hooks/           # Custom React hooks
│   └── .env                 # Client environment variables
├── server/                  # Express backend
│   ├── routes/              # API route handlers
│   │   ├── auth.mjs         # Auth verification
│   │   ├── badge-awards.mjs # Badge system
│   │   ├── watchlist.mjs    # Watchlist CRUD
│   │   ├── transactions.mjs # Buy/sell trades
│   │   └── ...
│   ├── middleware/
│   │   └── ensure-auth.mjs  # JWT verification middleware
│   ├── services/
│   │   ├── stocks-cache.mjs # Stock data caching
│   │   └── streak.mjs       # Streak tracking logic
│   ├── config/
│   │   ├── env.mjs          # Environment loader
│   │   └── supabase.mjs     # Supabase client
│   └── .env                 # Server environment variables
├── supabase/
│   └── migrations/          # Database schema (001-018)
├── AGENTS.md                # AI assistant context
├── GOOGLE_OAUTH_SETUP.md   # OAuth setup guide
└── README.md                # This file
```

## Additional Documentation

- **[AGENTS.md](AGENTS.md)** - Comprehensive project context for AI coding assistants
- **[GOOGLE_OAUTH_SETUP.md](GOOGLE_OAUTH_SETUP.md)** - Step-by-step Google OAuth configuration
- **[meetings.md](meetings.md)** - Sprint standup notes
- **[retrospective_meetings.md](retrospective_meetings.md)** - Sprint retrospectives
- **[supabase/LocalEnv-Guide.md](supabase/LocalEnv-Guide.md)** - Local Supabase development setup

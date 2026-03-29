# Stocked

**Team: Artem Brandt, Antoine Labbe, Riad Maaji, and Yan Chi Ng**

> A real-time practice trading platform that combines financial education with hands-on trading simulation.

## Project Description

Stocked is a web-based trading simulation platform built for aspiring traders who want to learn the markets without financial risk. Users practice buying and selling stocks using virtual currency, powered by live market data from Finnhub. The platform provides structured educational courses backed by real historical stock data, an AI-powered trading mentor, and social features like streaks and badges to keep learners engaged.

### Key Functionality

- **Live Dashboard** — Real-time stock prices with interactive TradingView charts, stock watchlists, and search
- **Trading Sandbox** — Buy and sell stocks with virtual money; full portfolio tracking with net-worth calculations
- **Educational Courses** — Progressive lessons from beginner to advanced, with quizzes and progress tracking
- **AI Trading Mentor** — Google Gemini-powered chat assistant for answering trading questions in context
- **Partner Ecosystem** — Stripe-based partner subscriptions allowing educators to create and gate their own courses
- **Badges & Streaks** — Gamification through daily streak tracking and badge tiers earned via course completion
- **Authentication** — Email/password and Google OAuth with JWT-verified protected routes

### Screenshots

| Landing Page | Dashboard |
|---|---|
| ![Landing Page](docs/screenshots/landing-page.png) | ![Dashboard](docs/screenshots/dashboard.png) |

| Learn Page | Sandbox (Practice Trading) |
|---|---|
| ![Learn Page](docs/screenshots/learn-page.png) | ![Sandbox](docs/screenshots/sandbox.png) |

| Portfolio | Partners |
|---|---|
| ![Portfolio](docs/screenshots/portfolio.png) | ![Partners](docs/screenshots/partners-page.png) |

| Profile & Partner Dashboard | About Us |
|---|---|
| ![Profile](docs/screenshots/profile.png) | ![About Us](docs/screenshots/about-us.png) |

## Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19 (Vite 7), React Router 7, CSS Modules |
| **Backend** | Node.js, Express 5 |
| **Database** | PostgreSQL via Supabase |
| **File Storage** | Supabase Storage (profile avatars) |
| **Auth** | Supabase Auth (email/password + Google OAuth) |
| **Stock Data** | Finnhub API (real-time quotes, 5-min batch cache) |
| **AI Mentor** | Google Gemini API (`@google/generative-ai`) |
| **Payments** | Stripe (partner subscription billing) |
| **Charts** | TradingView Lightweight Charts |
| **Deployment** | Azure App Service (dev + prod) |
| **CI/CD** | GitLab CI Pipelines |
| **SAST** | Semgrep (integrated in GitLab CI) |
| **Monitoring** | UptimeRobot (HTTP health checks) |
| **Testing** | Mocha + Chai + Supertest + Sinon (server), Vitest + React Testing Library (client), Stryker (mutation testing) |

### Interesting Discoveries

- **Supabase email rate limits:** Supabase's free tier enforces a hard limit of **2 confirmation emails per hour**. We discovered this midway through development and implemented Google OAuth as a bypass — users who sign up with Google skip email verification entirely.
- **Stock cache warm strategy:** Finnhub's free tier allows only 60 API calls/minute. Instead of making a request per client, the server warms a shared in-memory cache on startup and refreshes it every 5 minutes in the background. If a refresh fails, it serves stale data with an `isStale: true` flag so the frontend can show a warning without breaking.
- **Rolling chart history:** Since Finnhub only returns the current quote (not historical intraday data) on the free tier, the server builds rolling chart history by accumulating data points on each cache refresh. This gives users a live-updating chart even without a WebSocket or paid historical API.
- **Azure `WEBSITE_RUN_FROM_PACKAGE`:** Using run-from-package mode on Azure Web Apps made deployments faster and more reliable because the app runs directly from the zip artifact without an extraction step.

## Deployment

### Production
- **URL:** [https://stocked-production-d6hfhqduhmfmcbhg.eastus-01.azurewebsites.net/](https://stocked-production-d6hfhqduhmfmcbhg.eastus-01.azurewebsites.net/)

### Development
- **URL:** [https://stocked-dev-ducsbjbqf9h7d7hw.eastus-01.azurewebsites.net/](https://stocked-dev-ducsbjbqf9h7d7hw.eastus-01.azurewebsites.net/)

### Deployment Procedure

The project uses GitLab CI/CD with automated deployments to Azure App Service. No manual deployment steps are needed — merging code is sufficient.

**Pipeline stages:** `lint → build → test → release → deploy`

| Trigger | Branch | Target |
|---|---|---|
| Push/merge to `dev` | `dev` | **Development** Azure Web App |
| Push/merge to `main` | `main` (default) | **Production** Azure Web App |
| Merge Request opened | Any → `dev` or `main` | Lint + Build + Test + SAST only (no deploy) |
| Draft/WIP MR | Any | **Pipeline skipped entirely** |

**How it works:**

1. **Lint** — ESLint runs against the client code
2. **Build** — Vite builds the React frontend (requires `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY` CI variables)
3. **Test** — Server tests (Mocha) and client tests (Vitest) run in parallel
4. **SAST** — Semgrep scans for security vulnerabilities on every MR and branch push
5. **Release** — The client build (`client/dist`) and server code are zipped into a single artifact
6. **Deploy** — Azure CLI authenticates with a service principal and deploys the zip artifact to the target Web App. Environment variables are pushed to Azure App Settings before deployment.

Dev and prod use **separate Azure service principals** and **separate resource groups** for isolation. CI/CD variables (`AZ_SP_ID`, `PROD_AZ_SP_ID`, etc.) are stored as masked/protected variables in GitLab.

### Health Check Monitoring

To ensure product stability, we integrated a diagnostic monitoring service. We evaluated different downtime monitoring systems and chose **UptimeRobot**.

**Reasoning for choosing UptimeRobot:**
- **Ease of Use:** Simple and quick to configure, with instant email alerts when the service goes down.
- **Free Tier:** Generous 5-minute interval checks perfect for a Proof of Concept without added cost.
- **Reliability:** Industry-standard tool for simple ping-based and HTTP endpoint health checks.

The server exposes a `GET /api/health` endpoint that returns `{ "status": "OK", "timestamp": "..." }` for the monitor to ping.

**Live Status Page:**
[https://stats.uptimerobot.com/fEbWCM8cbL](https://stats.uptimerobot.com/fEbWCM8cbL)

## Project Setup

First, clone this git repository using HTTPS/SSH.

### 1. Client Setup

```bash
cd client
npm install
```

Create a `.env` file in `/client` by copying the example:

```bash
cp .env.example .env
```

Fill in the following values:

```env
# Required — Supabase (get from Supabase Dashboard → Settings → API)
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>

# Required — Stripe (get from Stripe Dashboard → Developers → API keys)
VITE_STRIPE_PUBLISHABLE_KEY=<your-publishable-key>
VITE_STRIPE_CREATE_INTENT_ENDPOINT=/api/payments/create-intent
VITE_STRIPE_RETURN_PATH=/billing
VITE_STRIPE_PARTNER_CREATE_INTENT_ENDPOINT=/api/payments/create-partner-signup-intent
VITE_STRIPE_PARTNER_VERIFY_PAYMENT_ENDPOINT=/api/payments/verify-partner-signup-payment

# Optional — Feature flag for partner course access gating
VITE_ENABLE_PARTNER_COURSE_ACCESS=true
```

### 2. Server Setup

```bash
cd server
npm install
```

Create a `.env` file in `/server` by copying the example:

```bash
cp .env.example .env
```

Fill in the following values:

```env
PORT=3000
NODE_ENV=development

# Required — Supabase (get from Supabase Dashboard → Settings → API)
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_KEY=<your-service-role-key>

# Required — Finnhub (get from https://finnhub.io/dashboard)
FINNHUB_API_KEY=<your-finnhub-api-key>

# Required — Stripe (get from Stripe Dashboard → Developers → API keys)
STRIPE_SECRET_KEY=sk_test_<your-secret-key>
STRIPE_PRICE_ID_MONTHLY=price_<your-monthly-price-id>

# Required — Google Gemini AI Mentor (get from https://aistudio.google.com/apikey)
GEMINI_API_KEY=<your-gemini-api-key>

# CORS
CLIENT_URL=http://localhost:5173

# Optional — top 5 educational stock symbols for batch endpoint
EDUCATIONAL_STOCK_SYMBOLS=SPY,AAPL,MSFT,NVDA,GOOGL

# Optional — feature flag for partner course access gating
ENABLE_PARTNER_COURSE_ACCESS=true
```

### 3. Supabase Setup

- Create a Supabase account if you don't have one and login
- Create an Organization, then create a new project for your own Postgres database
- Click the Connect button at the top → API Keys
- Copy the **Project URL** and **Anon Key** into your `.env` file in `/client`
- Copy the **Project URL**, **Anon Key**, and **Service Role Key** into your `.env` file in `/server`
- Apply SQL migrations in `supabase/migrations/` sequentially (001 through 029) before running the app locally
  - Key migrations include: profiles, badges, avatars, comments, balance, portfolios, transactions, courses, progress, watchlist, streak activity, partner roles, billing/subscriptions, course access requests

### 4. Finnhub Setup

- Create a Finnhub account on [finnhub.io](https://finnhub.io) if you don't have one and login
- Copy your free API key and put it in your `.env` file in `/server`
- Optional: set `EDUCATIONAL_STOCK_SYMBOLS` in `/server/.env` as a comma-separated list.
  - Example: `EDUCATIONAL_STOCK_SYMBOLS=SPY,AAPL,MSFT,NVDA,GOOGL`
  - The server always uses exactly 5 symbols: custom symbols first, then defaults as fallback.

### 5. Stripe Setup

- Create a Stripe account at [stripe.com](https://stripe.com) (use Test Mode for development)
- Go to Developers → API keys and copy the **Secret Key** and **Publishable Key**
- Create a Product with a recurring monthly price. Copy the **Price ID** → `STRIPE_PRICE_ID_MONTHLY`
- Use test card number `4242 4242 4242 4242` for successful payments

### 6. Google OAuth Setup (Optional but Recommended)

**Why:** Supabase has a strict rate limit of 2 emails per hour for registration/password resets. Google OAuth bypasses this entirely.

For detailed setup instructions, see [GOOGLE_OAUTH_SETUP.md](GOOGLE_OAUTH_SETUP.md).

**Quick steps:**
1. Create a Google Cloud project
2. Configure OAuth consent screen
3. Create OAuth 2.0 Client ID
4. Add credentials to Supabase Dashboard (Authentication → Providers → Google)
5. No additional environment variables needed for the client

Once configured, users can sign up/login with Google instantly without email verification.

### Running the App Locally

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

## CI/CD Pipeline

GitLab CI validates and deploys the project automatically. The pipeline is defined in `.gitlab-ci.yml`.

| Stage | Job | Description |
|---|---|---|
| `lint` | `lint-client` | Runs ESLint on the React frontend |
| `build` | `build-frontend` | Vite production build of the client |
| `test` | `test-server` | Mocha server-side unit + integration tests |
| `test` | `test-client` | Vitest frontend component + unit tests |
| `test` | `semgrep-sast` | Semgrep SAST security scanning |
| `release` | `build-app-archive` | Zips `client/dist` + `server` into a release artifact |
| `deploy` | `deploy-dev` | Deploys to Azure dev environment (on `dev` branch push) |
| `deploy` | `deploy-prod` | Deploys to Azure production (on `main` branch push) |

## Authentication & Security

### JWT Token Verification

All protected routes use the `ensureAuth` middleware that verifies Supabase JWT tokens on every request:

- **Location:** `server/middleware/ensure-auth.mjs`
- **How it works:** Validates the `Authorization: Bearer <token>` header using Supabase's `auth.getUser()`
- **Security:** Server fetches user data from the verified token (no client input trusted)
- **Protected routes:** transactions, user-info, progress, comments (POST), watchlist, badges, create-course, payments, course-access, ai-chat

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

## API Endpoints Summary

### Base URL: `/api`

### General
- `GET /api/hello` — Health test endpoint
- `GET /api/health` — Monitoring health check (`{ status: "OK", timestamp }`)

### Authentication
- `POST /api/auth/verify` — Verify JWT token and return user info

### Stock Data
- `GET /api/stock/:symbol` — Single Finnhub quote (legacy route)
- `GET /api/stocks/quotes` — Batch quotes for configured educational symbols (with cache metadata)
- `GET /api/stocks/quote/:symbol` — Single-symbol read from the shared batch cache

### User Management
- `GET /api/user-info/balance` — Get user balance (protected)
- `GET /api/user-info/shares` — Get user's stock holdings (protected)
- `GET /api/user-info/net-worth` — Calculate net worth (protected)

### Comments
- `GET /api/comments?lessonId=:lessonId` — Get comments for a lesson (lesson-scoped)
- `POST /api/comments` — Create a comment (protected, requires `lessonId`, `comment`)

### Trading & Portfolio
- `POST /api/transactions/buy` — Buy stock shares (protected)
- `POST /api/transactions/sell` — Sell stock shares (protected)
- `GET /api/transactions/history` — Get transaction history (protected)

### Watchlist
- `GET /api/watchlist` — Get user's watchlist (protected)
- `POST /api/watchlist` — Add stock to watchlist (protected)
- `DELETE /api/watchlist/:symbol` — Remove stock from watchlist (protected)

### Course & Progress
- `GET /api/courses` — Get all courses
- `GET /api/courses/:id` — Get specific course with lessons
- `POST /api/progress/complete-lesson` — Mark lesson as visited (protected)
- `GET /api/progress/course/:courseId` — Get course progress (protected)

### Course Authoring
- `GET /api/create-course` — Get all courses created by user (protected)
- `POST /api/create-course` — Create a new course (protected)

### Course Access (Partner Gating)
- `POST /api/course-access/request` — Request access to a partner course (protected)
- `GET /api/course-access/status` — Check access status for a course (protected)
- `GET /api/course-access/requests` — List access requests for a partner's courses (protected)
- `POST /api/course-access/approve` — Approve/deny an access request (protected)

### Badges
- `POST /api/badges/award` — Check and award badges based on progress (protected)
- **Badge tiers:** start (default), bronze (complete course 1), silver (complete course 2)

### AI Mentor
- `POST /api/ai/chat` — Send a message to the Gemini-powered trading mentor (protected)

### Payments (Stripe)
- `POST /api/payments/create-intent` — Create a Stripe payment intent
- `POST /api/payments/create-partner-signup-intent` — Create partner subscription intent
- `POST /api/payments/verify-partner-signup-payment` — Verify partner subscription payment

### Partners
- `GET /api/partners` — List all partner accounts
- `GET /api/partners/:id` — Get partner profile details

### Questions (Quiz)
- `POST /api/question/check-answer` — Validate quiz answer

## Key Features

### Badge System
- Progressive achievement system with tiers: start, bronze, silver (gold, platinum, diamond, ruby planned)
- Badges awarded automatically based on course completion
- **Bronze:** Complete Course 1 (Stock Market Fundamentals)
- **Silver:** Complete Course 2 (Liquidity Foundations)
- Real-time badge notifications with celebratory UI
- Badge display on user profile page

### Streak Tracking
- Daily activity tracking for login, lesson completion, and trades
- Persistent streak counter displayed in header
- UTC-based date tracking for consistency
- Activity types: `login`, `lesson`, `trade`
- **Location:** `server/services/streak.mjs`

### Watchlist Feature
- Personal stock watchlist for quick access
- Add/remove stocks with one click
- Filter sidebar view to show only watchlisted stocks
- Persisted per user in database

### Portfolio Management
- Virtual trading with practice money
- Buy/sell stock shares
- Real-time portfolio valuation with historical tracking
- Transaction history tracking
- Net worth calculation

### AI Trading Mentor
- Google Gemini-powered conversational assistant
- Context-aware trading advice and educational guidance
- Accessible from lesson pages
- **Location:** `server/services/gemini.mjs`, `client/src/components/AiMentor/`

### Partner Ecosystem
- Stripe-based partner subscriptions for educators
- Partners can create custom courses with full authoring tools
- Course access gating with request/approval workflow
- Partner profile pages and dashboards
- **Locations:** `server/routes/partners.mjs`, `server/routes/payments.mjs`, `server/routes/course-access.mjs`

### Course Authoring (Beta)
- Teachers/admins can create custom courses
- Course creation UI with title, description, difficulty
- Foundation for user-generated educational content
- **Location:** `client/src/components/pages/CreateCourse.jsx`

### Security Features
- JWT token verification on all protected routes
- Server-side username fetching (no client input trusted)
- Profanity filtering for usernames
- Row Level Security (RLS) policies on all database tables
- CORS protection
- Supabase Auth session management
- SAST scanning (Semgrep) in CI/CD pipeline

### UI/UX
- Dark theme throughout
- Badge notification animations
- Nested comment threads
- Password strength indicators
- Google OAuth one-click login
- Responsive mobile design with slide-in drawer navigation
- Error handling with user-friendly messages

## Shared Cache Runtime Notes

- The server warms stock data cache on startup and refreshes it every 5 minutes in the background.
- Stale-safe fallback is enabled: if Finnhub refresh fails, the API can serve last known cached data with `isStale: true`.
- For the current single-instance deployment plan, keep one app instance for consistent in-memory cache behavior.
- On Azure App Service, enable **Always On** so periodic cache refresh continues even when traffic is low.
- If you scale to multiple instances later, move cache state to a shared store (for example Redis) to keep chart data consistent across instances.

## Key Dependencies

### Server
- **express** (^5.2.1) — Web framework
- **@supabase/supabase-js** (^2.93.3) — Database, auth, and storage client
- **stripe** (^20.4.1) — Payment processing
- **@google/generative-ai** (^0.24.1) — Google Gemini AI SDK
- **cors** (^2.8.6) — Cross-origin resource sharing
- **dotenv** (^17.3.1) — Environment variable management
- **node-cache** (^5.1.2) — In-memory caching for stock data

### Client
- **react** (^19.2.0) — UI framework
- **react-router-dom** (^7.13.0) — Client-side routing
- **@supabase/supabase-js** (^2.93.3) — Supabase client SDK
- **@stripe/react-stripe-js** (^3.8.0) — Stripe Elements for React
- **@stripe/stripe-js** (^4.10.0) — Stripe.js SDK
- **lightweight-charts** (^5.1.0) — Stock chart visualization (TradingView)
- **react-markdown** (^10.1.0) — Markdown rendering for course content
- **bad-words** (^4.0.0) — Profanity filtering for usernames
- **html-react-parser** (^5.2.17) — HTML parsing for rich content
- **prop-types** (^15.8.1) — Runtime type checking

### Dev Dependencies
- **Testing:** mocha, chai, vitest, @testing-library/react, supertest, sinon, @stryker-mutator/core (mutation testing)
- **Linting:** eslint with React plugins
- **Build:** vite, nodemon, cross-env

## Project Structure

```
stocked-project/
├── client/                        # React frontend (Vite)
│   ├── src/
│   │   ├── auth/                  # Auth context, hooks, validators
│   │   ├── components/
│   │   │   ├── AiMentor/          # AI trading mentor chat UI
│   │   │   ├── Trading-Hub/       # Trading components
│   │   │   ├── Visualizers/       # Stock chart components
│   │   │   ├── common/            # Shared UI components
│   │   │   ├── templates/         # Layout templates
│   │   │   └── pages/             # Page components:
│   │   │       ├── Dashboard      # Stock quotes + chart
│   │   │       ├── Courses        # Course grid + progress
│   │   │       ├── Course/Lesson  # Individual course/lesson views
│   │   │       ├── Portfolio      # Holdings + net worth
│   │   │       ├── Sandbox        # Practice trading
│   │   │       ├── Profile        # User settings + badges
│   │   │       ├── Partners       # Partner directory
│   │   │       ├── Billing        # Stripe subscription UI
│   │   │       ├── CreateCourse   # Course authoring tool
│   │   │       └── Login/Register # Auth pages
│   │   ├── context/               # React contexts (StockData, Badge, Viz)
│   │   ├── hooks/                 # Custom hooks (useProgress)
│   │   ├── data/                  # Static course data
│   │   └── styles/                # Shared CSS
│   ├── .env.example               # Client env template
│   └── vite.config.js             # Vite config with API proxy
├── server/                        # Express backend
│   ├── bin/www                    # Entrypoint + cache warm
│   ├── routes/
│   │   ├── auth.mjs               # Auth verification
│   │   ├── stocks.mjs             # Batch stock quotes
│   │   ├── stock-info.mjs         # Legacy single quote
│   │   ├── comments.mjs           # Lesson comments CRUD
│   │   ├── transactions.mjs       # Buy/sell trades
│   │   ├── user-info.mjs          # Balance/shares/net-worth
│   │   ├── progress.mjs           # Course/lesson progress
│   │   ├── watchlist.mjs          # Watchlist CRUD
│   │   ├── courses.mjs            # Course catalog
│   │   ├── create-course.mjs      # Course authoring
│   │   ├── course-access.mjs      # Partner course gating
│   │   ├── badge-awards.mjs       # Badge system
│   │   ├── ai-chat.mjs            # Gemini AI mentor
│   │   ├── payments.mjs           # Stripe billing
│   │   ├── partners.mjs           # Partner profiles
│   │   └── questions.mjs          # Quiz answers
│   ├── middleware/
│   │   ├── ensure-auth.mjs        # JWT verification
│   │   └── cache-60.mjs           # 60s cache (legacy route)
│   ├── services/
│   │   ├── stocks-cache.mjs       # Stock data caching + rolling history
│   │   ├── gemini.mjs             # Gemini AI integration
│   │   ├── streak.mjs             # Streak tracking logic
│   │   ├── portfolio-valuations.mjs # Portfolio value snapshots
│   │   ├── quote-price.mjs        # Price lookup helper
│   │   └── course-access-guard.mjs # Partner access enforcement
│   ├── config/
│   │   ├── env.mjs                # dotenv loader (ENV_FILE aware)
│   │   └── supabase.mjs           # Supabase client
│   ├── test/                      # 23 test files (Mocha + Chai)
│   ├── .env.example               # Server env template
│   └── stryker.config.json        # Mutation testing config
├── supabase/
│   └── migrations/                # SQL migrations (001-029)
├── docs/
│   ├── screenshots/               # README screenshots
│   └── partner-course-access-lifecycle.md
├── AGENTS.md                      # AI assistant context
├── GOOGLE_OAUTH_SETUP.md          # OAuth setup guide
├── meetings.md                    # Sprint standup notes
├── retrospective_meetings.md      # Sprint retrospectives
├── .gitlab-ci.yml                 # CI/CD pipeline config
└── README.md                      # This file
```

## Additional Documentation

- **[AGENTS.md](AGENTS.md)** — Comprehensive project context for AI coding assistants
- **[GOOGLE_OAUTH_SETUP.md](GOOGLE_OAUTH_SETUP.md)** — Step-by-step Google OAuth configuration
- **[meetings.md](meetings.md)** — Sprint standup notes
- **[retrospective_meetings.md](retrospective_meetings.md)** — Sprint retrospectives
- **[supabase/LocalEnv-Guide.md](supabase/LocalEnv-Guide.md)** — Local Supabase development setup
- **[docs/partner-course-access-lifecycle.md](docs/partner-course-access-lifecycle.md)** — Partner course access request workflow
- **[server/Stripe_Usage.md](server/Stripe_Usage.md)** — Stripe integration quick reference

## Credits & References

### APIs & Services
- **[Finnhub](https://finnhub.io/)** — Real-time stock quote data
- **[Supabase](https://supabase.com/)** — PostgreSQL database, authentication, and file storage
- **[Google Gemini](https://ai.google.dev/)** — AI-powered trading mentor
- **[Stripe](https://stripe.com/)** — Payment processing for partner subscriptions
- **[UptimeRobot](https://uptimerobot.com/)** — Production uptime monitoring

### Libraries
- **[TradingView Lightweight Charts](https://github.com/nickolay/lightweight-charts)** — Interactive stock chart visualization
- **[React Markdown](https://github.com/remarkjs/react-markdown)** — Renders course content from markdown
- **[bad-words](https://github.com/web-mech/badwords)** — Profanity filtering

### Tools & Infrastructure
- **[Azure App Service](https://azure.microsoft.com/)** — Cloud hosting (dev + production)
- **[GitLab CI/CD](https://docs.gitlab.com/ee/ci/)** — Automated testing and deployment pipeline
- **[Semgrep](https://semgrep.dev/)** — Static Application Security Testing (SAST)
- **[Stryker Mutator](https://stryker-mutator.io/)** — Mutation testing framework

### Acknowledgements
- **Dawson College** — 420-620-DW Web Development course
- **Instructor** — For guidance and project requirements

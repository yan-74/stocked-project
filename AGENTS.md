# AGENTS.md - Stocked Project Context

> This file provides comprehensive context for AI coding assistants working on the Stocked project.

---

## Project Overview

**Project Name:** Stocked  
**Internal Codename:** Project Index  
**Company:** Stocked Incorporated  
**Course:** 420-620-DW Web Development (Dawson College)  
**Type:** Capstone Project - Proof of Concept (PoC)

### Description

Stocked is a real-time practice trading platform that combines financial education with hands-on trading simulation. Users learn about trading through interactive courses backed by historical stock data, while practicing with virtual money in a risk-free sandbox environment.

### Core Value Proposition

- Free courses using real historical stock data
- Risk-free trading practice with virtual currency
- Progressive learning from beginner to advanced
- Social features (streaks, sharing) for engagement

---

## Team

| Name | Role |
|------|------|
| Artem Brandt | Developer |
| Yan Chi Ng | Developer |
| Antoine Labbe | Developer |
| Riad Maaji | Developer |

---

## Tech Stack (PERN)

| Layer | Technology |
|-------|------------|
| **Frontend** | React (Vite), React Router, CSS |
| **Backend** | Node.js, Express.js |
| **Database** | PostgreSQL via Supabase |
| **File Storage** | Supabase Storage |
| **Auth** | Supabase Auth |
| **Stock Data API** | Finnhub API |
| **Deployment** | Azure Web Services |
| **CI/CD** | GitLab Pipelines |
| **Package Manager** | npm |

### Key Dependencies

```json
{
  "server": {
    "express": "^5.x",
    "cors": "^2.x",
    "node-cache": "^5.x",
    "@supabase/supabase-js": "^2.x"
  },
  "client": {
    "react": "^19.x",
    "react-router-dom": "^7.x",
    "lightweight-charts": "for stock charts",
    "@supabase/supabase-js": "^2.x"
  }
}
```

> **Note:** The server currently loads environment variables with `dotenv` in `server/config/env.mjs` (supports `ENV_FILE` override).

---

## Project Structure

```
stocked-project/
├── server/
│   ├── bin/
│   │   └── www                     # Server entrypoint + stocks cache warm/interval refresh
│   ├── config/
│   │   ├── env.mjs                 # dotenv loader (ENV_FILE aware)
│   │   └── supabase.mjs            # Supabase client (DB/Auth/Storage)
│   ├── routes/
│   │   ├── stock-info.mjs          # Legacy single quote route (/api/stock/:symbol)
│   │   ├── stocks.mjs              # Batch quote routes (/api/stocks/quotes, /api/stocks/quote/:symbol)
│   │   ├── comments.mjs            # Lesson-scoped comments CRUD
│   │   ├── questions.mjs           # Quiz answer check
│   │   ├── transactions.mjs        # Buy/sell sandbox transactions
│   │   ├── user-info.mjs           # Balance/shares/net-worth endpoints
│   │   ├── progress.mjs            # Course/lesson progress endpoints
│   │   └── auth.mjs                # Auth helper endpoints
│   ├── services/
│   │   └── stocks-cache.mjs        # Shared 5-min cache + stale fallback + rolling history
│   ├── middleware/
│   │   └── cache-60.mjs            # Legacy 60s cache middleware (stock-info route)
│   ├── scripts/
│   │   └── seed-courses.mjs        # Seeds courses/lessons/sections/exercises
│   ├── test/
│   │   ├── stocks.test.js
│   │   ├── comments.test.js
│   │   ├── transactions.test.js
│   │   ├── progress.test.js
│   │   ├── auth.test.js
│   │   └── ...                     # Other route/unit tests
│   └── app.mjs
├── client/
│   ├── src/
│   │   ├── auth/
│   │   ├── context/                # StockDataContext + hooks
│   │   ├── components/
│   │   │   ├── pages/              # Dashboard, Courses, Course, Lesson, etc.
│   │   │   ├── CommentSection.jsx
│   │   │   └── Visualizers/
│   │   ├── data/
│   │   │   └── course-data.js
│   │   ├── App.jsx
│   │   ├── Layout.jsx
│   │   └── supabaseClient.js
│   ├── .env.example
│   └── package.json
├── supabase/
│   └── migrations/                 # SQL migrations (profiles, comments, courses, progress, etc.)
├── .gitlab/
│   ├── prompt-history.md
│   ├── merge_request_templates/
│   └── issue_templates/
├── meetings.md
├── retrospective_meetings.md
├── README.md
├── AGENTS.md
└── .gitlab-ci.yml
```

---

## Environment Variables

### Server (`/server/.env`)

```env
PORT=3000
NODE_ENV=development

# Supabase (Required)
# Get from: Supabase Dashboard → Settings → API
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_KEY=eyJhbGci...

# Finnhub API (Required for stock data)
# Get from: https://finnhub.io/dashboard
FINNHUB_API_KEY=your-finnhub-api-key

# Optional: top 5 educational symbols for batch stock endpoint
EDUCATIONAL_STOCK_SYMBOLS=SPY,AAPL,MSFT,NVDA,GOOGL

# CORS
CLIENT_URL=http://localhost:5173
```

### Client (`/client/.env`)

> **Note:** The client uses Vite's proxy (`vite.config.js`) to forward `/api` requests to the server. No `VITE_API_URL` is needed.

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
```

---

## Database Schema

### Tables (Supabase PostgreSQL)

**Note:** Supabase Auth automatically creates and manages the `auth.users` table. Create a `profiles` table to store additional user data.

```sql
-- Profiles table (extends Supabase Auth users)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Auto-create profile on user signup (trigger)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (new.id, COALESCE(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)));
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Comments table (PoC requirement)
-- Assumes `lessons` exists (see 009_courses.sql migration).
CREATE TABLE comments (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  comment TEXT NOT NULL,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Images table (PoC requirement)
CREATE TABLE images (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  image_uri TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE images ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Public profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Comments are viewable by everyone" ON comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can insert comments" ON comments FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Images are viewable by everyone" ON images FOR SELECT USING (true);
CREATE POLICY "Authenticated users can insert images" ON images FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Also see existing migrations for courses/lessons/exercises/progress/portfolios/transactions.
```

### Supabase Storage Buckets

Create via **Dashboard → Storage → New Bucket**:
- **Bucket name:** `images`
- **Public:** Yes (for public URLs)

```sql
-- Storage RLS policies (run in SQL Editor)
CREATE POLICY "Anyone can view images" ON storage.objects 
  FOR SELECT USING (bucket_id = 'images');

CREATE POLICY "Authenticated users can upload images" ON storage.objects 
  FOR INSERT WITH CHECK (bucket_id = 'images' AND auth.role() = 'authenticated');
```

---

## API Specification

### Base URL: `/api`

### Hello World (P0)
```
GET /api/hello
Response: { "message": "Hello World" }
```

### Authentication - Supabase Auth (P0)

Authentication is handled client-side via Supabase Auth SDK. Server validates sessions.

```
# Client-side (React) - use Supabase directly:
supabase.auth.signUp({ email, password })
supabase.auth.signInWithPassword({ email, password })
supabase.auth.signOut()
supabase.auth.getSession()

# Server-side session verification:
POST /api/auth/verify
Headers: { "Authorization": "Bearer <access_token>" }
Response: { "user": { "id": "...", "email": "..." } }
```

### Comments (P0)
```
GET /api/comments?lessonId=1-2
Response: [{ "id": 1, "username": "...", "comment": "...", "lesson_id": "1-2", "created_at": "...", "profile": {...} }]

POST /api/comments
Body: { "lessonId": "1-2", "username": "...", "comment": "...", "user_id": "..." }
Response: { "id": 1, "username": "...", "comment": "...", "lesson_id": "1-2", "created_at": "..." }
```

### Images - Supabase Storage (P1)
```
GET /api/images
Response: [{ "id": 1, "username": "...", "image_uri": "...", "created_at": "..." }]

POST /api/images
Body: FormData { name: "...", image: File }
Process: Upload to Supabase Storage → Store public URL in database
Response: { "id": 1, "username": "...", "image_uri": "https://xxx.supabase.co/storage/v1/...", "created_at": "..." }
```

### Stocks - Finnhub API (P2)
```
# Legacy single quote route (still available)
GET /api/stock/AAPL
Response: { "c": 178.42, "h": 181.62, "l": 174.32, "o": 176.08, "pc": 176.08, "t": 1234567890 }

# Primary dashboard route (shared batch cache)
GET /api/stocks/quotes
Response: {
  "symbols": ["SPY","AAPL","MSFT","NVDA","GOOGL"],
  "quotes": { "AAPL": { "c": 178.42, "d": 1.2, "dp": 0.7, "h": 181.62, "l": 174.32, "o": 176.08, "pc": 176.08, "t": 1234567890 } },
  "history": { "AAPL": [{ "time": 1234567800, "value": 178.42 }] },
  "isStale": false,
  "cachedAt": 1234567890000,
  "expiresAt": 1234568190000
}
```

### Questions (Quiz)
```
POST /api/question/check-answer
Body: { "answer": "2024-01-07" }
Response: { "message": "correct!" } or { "message": "incorrect!" }
```

---

## PoC Requirements & Priorities

### Priority System
- **P0** (~60%): Must complete for passing grade
- **P1** (~80-90%): Should complete for good grade
- **P2** (90%+): Nice to have for excellent grade

### P0 - Required Features

1. **Project Setup**
   - [x] Git repository with proper structure
   - [x] Node.js Express server
   - [x] React frontend (hello world)
   - [x] Hello World API endpoint
   - [x] Frontend calls API and displays result

2. **User Authentication**
   - [x] Users can register
   - [x] Users can login
   - [x] PostgreSQL users table (profiles via Supabase Auth)

3. **Comment System**
   - [x] Form with name + comment fields
   - [x] POST API stores to database
   - [x] GET API returns lesson-scoped comments (`lessonId` required)
   - [x] Display comments on lesson page

4. **Testing & CI/CD**
   - [x] Unit test for pure function (formatStock)
   - [x] Unit test for GET API (stock-info route)
   - [x] GitLab pipeline runs tests on merge

5. **Documentation**
   - [x] meetings.md with standup logs
   - [x] README.md with setup instructions

### P1 - Important Features

1. **Image Uploads (Supabase Storage)**
   - [ ] Form with image uploader + name field
   - [ ] Create Supabase Storage bucket for images
   - [ ] POST API uploads to Supabase Storage
   - [ ] Store public URL in database
   - [ ] GET API returns all images
   - [ ] Display images on page

2. **Deployment**
   - [x] Azure Web Service setup
   - [x] GitLab pipeline deploys on success

3. **Auth State**
   - [x] React context for Supabase Auth session
   - [x] Protected routes using session
   - [x] Auto-use logged-in user info

### P2 - Nice to Have (Stocked-Specific)

- [x] Main page visualizer with stock chart (IRT Visualizer)
- [ ] Stock list sidebar with search
- [x] Finnhub API integration for real-time quotes
- [x] Learn page with course grid
- [ ] Sandbox trading environment (placeholder page only)
- [ ] Streak feature
- [ ] Progress tracking

---

## UI/UX Design Guidelines

### Color Palette (Dark Theme)

```css
--bg-primary: #1a1a1a;      /* Main background */
--bg-secondary: #242424;     /* Cards, sidebar */
--bg-tertiary: #2d2d2d;      /* Inputs, hover states */
--accent-green: #4ade80;     /* Primary buttons, positive values */
--accent-red: #ef4444;       /* Negative values, errors */
--text-primary: #ffffff;     /* Main text */
--text-secondary: #9ca3af;   /* Muted text */
--border: #374151;           /* Borders */
```

### Component Patterns

**Navigation Bar:**
- Logo "Stocked" with chart icon on left
- Links: Dashboard, Learn, Portfolio, Sandbox, About Us
- Right side: Streak counter (logged in) OR Login/Sign Up buttons

**Buttons:**
- Primary (green): green background (#4ade80), black text, rounded corners
- Secondary (outline): gray border, white text, rounded corners

**Cards:**
- Dark background with subtle border (#374151)
- Rounded corners
- Consistent padding

**Forms:**
- Dark input backgrounds
- Subtle borders
- Green focus states

### Page Layouts

**Dashboard (Landing - Logged In):**
- Left sidebar: Stock list with search, filter tabs (All/Watchlist/ETFs)
- Main area: Selected stock info + price chart
- Stock info shows: Symbol, Name, Price, Change %, Open/High/Low/Volume
- "Practice Trade" button (green)

**Dashboard (Landing - Logged Out):**
- Same layout but with CTA banner at bottom
- "Want to practice trading AAPL risk-free?"
- "Get Started Free" button

**Learn Page (Logged In):**
- Top: "Continue Learning" card with current lesson
- Main: Course grid (2 columns) with difficulty labels
- Right sidebar: Progress %, Achievements, Practice Stats, Sandbox button

**Learn Page (Logged Out):**
- Hero section with CTA
- Course preview grid (3 columns)
- Each card shows: Icon, Title, Lesson count, "Sign up to start"

---

## Code Style & Conventions

### JavaScript/Node.js

```javascript
// Use async/await over callbacks
async function getComments() {
  try {
    const { data, error } = await supabase.from('comments').select('*');
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error fetching comments:', error);
    throw error;
  }
}

// Use destructuring
const { username, comment } = req.body;

// Use meaningful variable names
const userComments = await getCommentsByUserId(userId);
```

### React

```jsx
// Functional components with hooks
function CommentForm({ onSubmit }) {
  const [comment, setComment] = useState('');
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSubmit(comment);
    setComment('');
  };
  
  return (
    <form onSubmit={handleSubmit}>
      {/* ... */}
    </form>
  );
}

// Use named exports for components
export function CommentForm() { }

// Use default export for pages
export default function DashboardPage() { }
```

### File Naming

- Components: `PascalCase.jsx` (e.g., `CommentForm.jsx`)
- Utilities: `camelCase.js` (e.g., `formatDate.js`)
- Routes: `kebab-case.mjs` (e.g., `stock-info.mjs`)
- CSS Modules: `ComponentName.module.css`

### Git Commit Messages

```
feat: add comment submission form
fix: resolve CORS issue with API calls
docs: update README with setup instructions
test: add unit tests for auth routes
chore: update dependencies
```

---

## Stock Data Sources

### Primary: Finnhub API (Real-time Quotes)

**Website:** https://finnhub.io

**Free Tier Limits:**
- 60 API calls/minute

**Quote Endpoint:**
```javascript
// Get real-time price data
GET https://finnhub.io/api/v1/quote?symbol=AAPL&token=YOUR_API_KEY

// Response:
{
  "c": 178.42,   // Current price
  "h": 181.62,   // High of day
  "l": 174.32,   // Low of day
  "o": 176.08,   // Open price
  "pc": 176.08,  // Previous close
  "t": 1234567890 // Timestamp
}
```

**Server-side Proxy Pattern:**
```javascript
// server/routes/stock-info.mjs
import express from 'express';
import process from 'node:process';
import cacheMiddleware from '../middleware/cache-60.mjs';

const router = express.Router();

router.get('/:symbol', cacheMiddleware, async (req, res) => {
  try {
    const { symbol } = req.params;
    const apiKey = process.env.FINNHUB_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ Error: 'FINNHUB_API_KEY is not configured' });
    }

    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
    const response = await fetch(url);

    if (!response.ok) {
      return res.status(response.status).json({ Error: `Finnhub API returned status ${response.status}` });
    }

    const data = await response.json();
    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ Error: error.message });
  }
});

export default router;
```

### Secondary: Kaggle Datasets (Backtesting/Courses)

For historical backtesting and course content, use these offline datasets:

1. **US Stocks & ETFs (Historical)**
   - URL: https://www.kaggle.com/datasets/borismarjanovic/price-volume-data-for-all-us-stocks-etfs
   - Contains: Daily OHLCV data for all US stocks

2. **NVDA Minute Data with Sentiment**
   - URL: https://www.kaggle.com/datasets/grap510/september-2024-nvda-minute-data-with-sentiment
   - Contains: Minute-level data with sentiment scores

3. **S&P 500 Intraday Data**
   - URL: https://www.kaggle.com/datasets/gratefuldata/intraday-stock-data-1-min-sp-500-2008-21
   - Contains: 1-minute intervals for S&P 500 stocks

---

## Testing

### Backend Tests (Mocha + Chai + Supertest + Sinon)

```javascript
import * as chai from 'chai';
const expect = chai.expect;

// Example: Testing a pure function
describe('calculateChange', () => {
  it('should return positive change when price goes up', () => {
    const result = calculateChange(150, 100);
    expect(result.change).to.equal(50);
  });

  it('should return negative change when price goes down', () => {
    const result = calculateChange(80, 100);
    expect(result.change).to.equal(-20);
  });
});
```

### Frontend Tests (Vitest + React Testing Library)

```javascript
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Dashboard from './components/pages/Dashboard';

describe('Dashboard', () => {
  it('renders main dashboard shell', () => {
    render(<Dashboard />);
    expect(screen.getByLabelText('Dashboard')).toBeInTheDocument();
  });
});
```

### API Tests (Supertest + Sinon)

```javascript
import request from 'supertest';
import sinon from 'sinon';
import express from 'express';
import stockRouter from '../routes/stock-info.mjs';

describe('GET /stock/:symbol', () => {
  let app;

  before(() => {
    process.env.FINNHUB_API_KEY = 'test-key';
    app = express();
    app.use('/stock', stockRouter);
  });

  it('should return stock info for a proper symbol', async () => {
    sinon.stub(globalThis, 'fetch').resolves({
      ok: true,
      json: async () => ({ c: 100 }),
    });
    const res = await request(app).get('/stock/AAPL');
    expect(res.status).to.equal(200);
    sinon.restore();
  });
});
```

### Run Tests

```bash
cd server
npm test

cd ../client
npm test
```

---

## GitLab CI/CD Pipeline

```yaml
# .gitlab-ci.yml (simplified overview — see actual file for full config)
# Container: node:24-bullseye
# Stages: lint, build, test, release, deploy
# Workflow: runs on default branch, dev, and merge_request_event
#
# - lint-client: runs eslint in client/
# - build-frontend: builds client, artifacts client/dist
# - test-server: runs server tests
# - test-client: runs frontend vitest suite
# - build-app-archive: creates release zip with client/dist + server
# - deploy: Azure CLI deploys to Azure Web App with env vars
```

---

## Common Commands

```bash
# Server
cd server
npm install           # Install dependencies
npm run dev           # Start with nodemon (hot reload)
npm start             # Start production server
npm test              # Run tests

# Client
cd client
npm install           # Install dependencies
npm run dev           # Start Vite dev server
npm run build         # Build for production
npm run preview       # Preview production build
npm run lint          # Lint frontend
npm test              # Run frontend tests

# Database (Supabase CLI - optional)
npx supabase login
npx supabase db reset         # Reset database
npx supabase gen types        # Generate TypeScript types
```

---

## Troubleshooting

### CORS / Cross-Origin Requests
```javascript
// In server/app.mjs
// Note: current setup commonly uses Vite proxy (dev) or same-origin serving (prod).
// Add CORS middleware if frontend and backend are hosted on different origins.
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
```

### Supabase Connection Issues
- Verify `SUPABASE_URL` and keys are correct
- Check if using `anon` key (client) vs `service` key (server)
- Ensure RLS (Row Level Security) policies are set correctly

### Supabase Auth Issues
- Make sure email confirmation is disabled for dev (Dashboard → Auth → Settings)
- Check that auth providers are enabled
- Verify redirect URLs are configured for OAuth

### Supabase Storage Issues
- Create a bucket first (Dashboard → Storage → New Bucket)
- Set bucket to "Public" for public image URLs
- Check RLS policies on storage.objects table
```sql
-- Allow public read access
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'images');
-- Allow authenticated uploads
CREATE POLICY "Authenticated Upload" ON storage.objects FOR INSERT WITH CHECK (auth.role() = 'authenticated');
```

### Finnhub API Issues
- Free tier: 60 calls/minute limit
- Check API key is valid at https://finnhub.io/dashboard
- Use server-side proxy to hide API key from client
- Handle rate limiting with exponential backoff

### React Router Blank Page
- Check `BrowserRouter` wraps `App`
- Verify route paths match exactly

### Environment Variables Not Loading
- Ensure `.env` is in the correct directory
- Restart the server after changes
- Use `VITE_` prefix for client-side vars in Vite

---

## Important Links

- **GitLab Repo:** [Team GitLab - dawson-cst-cohort-2026/620/section-1/Team-3/stocked-poc]
- **Supabase Dashboard:** https://supabase.com/dashboard
- **Finnhub Dashboard:** https://finnhub.io/dashboard
- **Finnhub API Docs:** https://finnhub.io/docs/api
- **Azure Portal:** https://portal.azure.com
- **Course Moodle:** [Check for updates and deadlines]

---

## Notes for AI Assistants

1. **This is a student project** - prioritize learning and clean code over complex solutions
2. **PoC first** - focus on P0 requirements before adding fancy features
3. **PERN stack** - PostgreSQL (Supabase), Express, React, Node.js
4. **Dark theme** - all UI should use the dark color palette
5. **Supabase JS client** is the primary way to interact with DB, Auth, and Storage
6. **Supabase Auth** - use client-side auth flow, server validates sessions
7. **Supabase Storage** - use for image uploads instead of Azure Blob
8. **Finnhub API** - proxy through Express server to hide API key, respect rate limits
9.  **No .env commits** - always use .env.example as template
10. **Test coverage** - at least one unit test and one API test required for P0
11. **Prompt history when proposing code changes** - When you propose or apply code changes (create/update/delete files or patches), append the full user prompt and a short action note to the repository's `prompt-history.md`. The project currently stores this file at `.gitlab/prompt-history.md`; create it if it doesn't exist. Follow the existing entry format in that file when appending.
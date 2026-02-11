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
| **Frontend** | React (Vite), React Router, TailwindCSS |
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
    "express": "^4.x",
    "cors": "^2.x",
    "dotenv": "^16.x",
    "@supabase/supabase-js": "^2.x",
    "finnhub": "^1.x",
    "multer": "^1.x"
  },
  "client": {
    "react": "^18.x",
    "react-router-dom": "^6.x",
    "recharts": "for charts",
    "@supabase/supabase-js": "^2.x"
  }
}
```

---

## Project Structure

```
stocked-poc/
├── server/
│   ├── config/
│   │   └── supabase.js      # Supabase client (DB, Auth, Storage)
│   ├── routes/
│   │   ├── auth.js          # Auth routes (uses Supabase Auth)
│   │   ├── comments.js      # Comment CRUD
│   │   ├── images.js        # Image upload/retrieval (Supabase Storage)
│   │   └── stocks.js        # Finnhub API proxy
│   ├── middleware/
│   │   └── auth.js          # Supabase session verification
│   ├── .env                 # Environment variables (DO NOT COMMIT)
│   ├── .env.example         # Template for .env
│   ├── package.json
│   └── index.js             # Entry point
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/         # Auth context (Supabase session)
│   │   ├── services/        # API calls
│   │   ├── lib/
│   │   │   └── supabase.js  # Supabase client for frontend
│   │   └── App.jsx
│   ├── .env
│   └── package.json
├── meetings.md              # Standup meeting logs (REQUIRED)
├── README.md                # Setup instructions, task ownership
├── AGENTS.md                # This file
└── .gitlab-ci.yml           # CI/CD pipeline
```

---

## Environment Variables

### Server (`/server/.env`)

```env
PORT=5000
NODE_ENV=development

# Supabase (Required)
# Get from: Supabase Dashboard → Settings → API
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_KEY=eyJhbGci...

# Finnhub API (Required for stock data)
# Get from: https://finnhub.io/dashboard
FINNHUB_API_KEY=your-finnhub-api-key

# CORS
CLIENT_URL=http://localhost:5173
```

### Client (`/client/.env`)

```env
VITE_API_URL=http://localhost:5000/api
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
CREATE TABLE comments (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  comment TEXT NOT NULL,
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

-- Future: Courses, Lessons, Progress, Portfolios, Trades, etc.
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
GET /api/comments
Response: [{ "id": 1, "username": "...", "comment": "...", "created_at": "..." }]

POST /api/comments
Body: { "username": "...", "comment": "..." }
Response: { "id": 1, "username": "...", "comment": "...", "created_at": "..." }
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
# Get stock quote
GET /api/stocks/quote?symbol=AAPL
Response: { "c": 178.42, "h": 181.62, "l": 174.32, "o": 176.08, "pc": 176.08, "t": 1234567890 }
# c = current, h = high, l = low, o = open, pc = previous close, t = timestamp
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
   - [ ] Node.js Express server
   - [ ] React frontend (hello world)
   - [ ] Hello World API endpoint
   - [ ] Frontend calls API and displays result

2. **User Authentication**
   - [ ] Users can register
   - [ ] Users can login
   - [ ] PostgreSQL users table

3. **Comment System**
   - [ ] Form with name + comment fields
   - [ ] POST API stores to database
   - [ ] GET API returns all comments
   - [ ] Display all comments on page

4. **Testing & CI/CD**
   - [ ] Unit test for pure function
   - [ ] Unit test for GET API
   - [ ] GitLab pipeline runs tests on merge

5. **Documentation**
   - [ ] meetings.md with standup logs
   - [ ] README.md with setup instructions

### P1 - Important Features

1. **Image Uploads (Supabase Storage)**
   - [ ] Form with image uploader + name field
   - [ ] Create Supabase Storage bucket for images
   - [ ] POST API uploads to Supabase Storage
   - [ ] Store public URL in database
   - [ ] GET API returns all images
   - [ ] Display images on page

2. **Deployment**
   - [ ] Azure Web Service setup
   - [ ] GitLab pipeline deploys on success

3. **Auth State**
   - [ ] React context for Supabase Auth session
   - [ ] Protected routes using session
   - [ ] Auto-use logged-in user info

### P2 - Nice to Have (Stocked-Specific)

- [ ] Main page visualizer with stock chart
- [ ] Stock list sidebar with search
- [ ] Finnhub API integration for real-time quotes
- [ ] Learn page with course grid
- [ ] Sandbox trading environment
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
- Primary (green): `bg-[#4ade80] text-black rounded-md px-4 py-2`
- Secondary (outline): `border border-gray-600 text-white rounded-md px-4 py-2`

**Cards:**
- Dark background with subtle border
- Rounded corners (`rounded-lg`)
- Consistent padding (`p-4` or `p-6`)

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
- Routes: `kebab-case.js` (e.g., `auth-routes.js`)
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
// server/routes/stocks.js
const express = require('express');
const router = express.Router();

const FINNHUB_BASE = 'https://finnhub.io/api/v1';
const API_KEY = process.env.FINNHUB_API_KEY;

router.get('/quote', async (req, res) => {
  try {
    const { symbol } = req.query;
    if (!symbol) {
      return res.status(400).json({ error: 'Symbol is required' });
    }
    
    const response = await fetch(
      `${FINNHUB_BASE}/quote?symbol=${symbol}&token=${API_KEY}`
    );
    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch quote' });
  }
});

module.exports = router;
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

### Unit Tests (Jest)

```javascript
// Example: Testing a pure function
describe('calculateProfitLoss', () => {
  it('should return positive profit', () => {
    expect(calculateProfitLoss(100, 150)).toBe(50);
  });
  
  it('should return negative loss', () => {
    expect(calculateProfitLoss(100, 80)).toBe(-20);
  });
});
```

### API Tests (Supertest)

```javascript
const request = require('supertest');
const app = require('../index');

describe('GET /api/hello', () => {
  it('should return hello world message', async () => {
    const res = await request(app).get('/api/hello');
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('Hello World');
  });
});
```

### Run Tests

```bash
cd server
npm test
```

---

## GitLab CI/CD Pipeline

```yaml
# .gitlab-ci.yml
stages:
  - build
  - test
  - deploy

variables:
  NODE_VERSION: "18"

build:
  stage: build
  image: node:${NODE_VERSION}
  script:
    - cd server && npm ci
    - cd ../client && npm ci && npm run build
  artifacts:
    paths:
      - client/dist/

test:
  stage: test
  image: node:${NODE_VERSION}
  script:
    - cd server && npm ci && npm test
  only:
    - merge_requests
    - main

deploy:
  stage: deploy
  image: node:${NODE_VERSION}
  script:
    - echo "Deploying to Azure..."
    # Add Azure deployment commands
  only:
    - main
  when: on_success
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

# Database (Supabase CLI - optional)
npx supabase login
npx supabase db reset         # Reset database
npx supabase gen types        # Generate TypeScript types
```

---

## Troubleshooting

### CORS Errors
```javascript
// In server/index.js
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
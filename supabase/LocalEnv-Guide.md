# Stocked Project --- Local Development Environment Guide

(Written by Artem. If you have questions or concerns, or I missed something, let me know!!)

This guide explains how to set up and use the **local Supabase development environment** for the Stocked project.

It ensures that: - Developers are **not dependent on cloud Supabase** -
Features and tests can be developed locally - Everyone follows the same
setup process

------------------------------------------------------------------------

# Prerequisites

Before starting, make sure you have the following installed:

## 1. Node.js

-   Recommended: **Node 22+**

-   Check your version:

``` bash
node -v
```

## 2️. Docker Desktop

Supabase local runs via Docker containers.

-   Install Docker Desktop: https://docs.docker.com/desktop/

-   After installing:

    -   Start Docker Desktop
    -   Ensure it is running before starting Supabase

Verify installation:

``` bash
docker --version
```

## 3️. Supabase CLI

**Supabase CLI is required to run the local Supabase stack.**

You **do NOT need to run supabase init** if the project already contains a supabase/ folder in the root directory.

```bash
npx supabase --version
```
If it prints a version, you're good.

If not, install it globally:
```bash
npm install -g supabase
```

Verify:
```bash
supabase --version
```

------------------------------------------------------------------------

# First Time Setup

If this is your first time working on the project locally:

## 1. Install dependencies

From project root:

``` bash
npm install
cd server && npm install
cd ../client && npm install
cd ..
```

## 2. Create Local Environment Files

### Server

Create:

    server/.env.local

Add your **local Supabase keys** (see below for where to get them):

    SUPABASE_URL=http://127.0.0.1:54321
    SUPABASE_SERVICE_KEY=YOUR_LOCAL_SECRET_KEY
    CLIENT_URL=http://localhost:5173
    FINNHUB_API_KEY=
    PORT=3000

### Client

Create:

    client/.env.localdev

Add:

    VITE_SUPABASE_URL=http://127.0.0.1:54321
    VITE_SUPABASE_ANON_KEY=YOUR_LOCAL_PUBLISHABLE_KEY


## Where to Get Local API Keys

After running:

``` bash
npx supabase start
```

You will see output like:

    🔑 Authentication Keys
    Publishable │ sb_publishable_XXXX
    Secret      │ sb_secret_XXXX

Use: - **Publishable → VITE_SUPABASE_ANON_KEY** - **Secret →
SUPABASE_SERVICE_KEY** - **Project URL → SUPABASE_URL**

You can also view them again by running:

``` bash
npx supabase status
```


## 3️. Start Local Supabase

``` bash
npx supabase start
```

Important local URLs:

  Service    URL
  ---------- ---------------------------------------------------------
  Studio     http://127.0.0.1:54323
  API        http://127.0.0.1:54321
  REST       http://127.0.0.1:54321/rest/v1
  Database   postgresql://postgres:postgres@127.0.0.1:54322/postgres


## 4️. Reset Database (First Time Only)

Apply migrations + seed:

``` bash
npx supabase db reset
```

## Why We Use Migrations (Important)

The `supabase/migrations/` folder contains version-controlled SQL files that define our database schema.

Each migration represents a specific schema change, such as:

- Creating tables  
- Adding columns  
- Adding policies (RLS)  
- Creating triggers  
- Modifying constraints  

So when you run the above command, Supabase will:
1) Recreate the local database
2) Apply all migration files in order
3) Rebuild the exact same schema for everyone

## **Important Rule!!**

Do NOT manually create tables in Supabase Studio.

If you need to change the database schema:

1) Create a new migration file in supabase/migrations
2) Commit it

Migrations are the single source of truth for our database structure.

------------------------------------------------------------------------

# ▶️ Starting Local Dev (Daily Use)

Every time you come back to the project:

## Step 1 --- Start Supabase (Docker Desktop must be open and running)

``` bash
npx supabase start
```

## Step 2 --- Start App (Local Mode)

From project root:

``` bash
npm run dev:local
```

This will: - Start server with `.env.local` - Start client in `localdev`
mode - Connect everything to local Supabase

------------------------------------------------------------------------

# ☁ Switching Back to Cloud

To use cloud Supabase instead:

``` bash
npm run dev
```

This runs the app using default `.env` files and Azure/cloud
configuration.

------------------------------------------------------------------------

# Resetting Local Database

If something breaks or you need fresh data:

``` bash
npx supabase db reset
```

If containers are corrupted:

``` bash
npx supabase stop
npx supabase start
npx supabase db reset
```

------------------------------------------------------------------------

# Creating Storage Buckets (Local)

Open Supabase Studio: http://127.0.0.1:54323

Navigate to: Storage → Create bucket

Create required buckets (example): - avatars - any other project buckets

Make sure permissions match production.

------------------------------------------------------------------------

# 🧾 Cheat Sheet

## Supabase

Start:

``` bash
npx supabase start
```

Stop:

``` bash
npx supabase stop
```

Reset DB:

``` bash
npx supabase db reset
```

Status:

``` bash
npx supabase status
```


## Project

Cloud:

``` bash
npm run dev
```

Local:

``` bash
npm run dev:local
```

Server only:

``` bash
cd server && npm run dev
```

Client only:

``` bash
cd client && npm run dev
```

------------------------------------------------------------------------

# Summary

Local environment includes: - Local PostgreSQL - Local Auth - Local
Storage - Local Edge runtime - Full Supabase stack in Docker

This ensures: - No dependency on cloud services - Safe development and
testing - Reproducible environment for all teammates

------------------------------------------------------------------------

End of Guide.

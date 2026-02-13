# Local Dev (Supabase Local)
This is based on https://supabase.com/docs/guides/local-development/cli/getting-started

We run a local Supabase stack (Auth + Postgres + Storage + Studio + local email inbox) using Docker.
This lets us develop without touching Supabase Cloud.

## Prerequisites
1) Docker Desktop (Windows)

Supabase local runs as Docker containers, so Docker Desktop must be installed and running.

Check:
```bash
docker --version
docker info
```

If docker info errors, Docker isn’t running / engine isn’t available yet.

2) Node.js 20+

We run Supabase CLI via npx, which needs Node 20+.

Check:
```bash
node -v
```

## Step 1 — Initialize Supabase locally (one-time per repo)

From repo root (same level as client/ and server/):

```bash
npx supabase init
```

What this generates

It creates a folder like:

supabase/
  config.toml


That config.toml is the local Supabase configuration (ports, enabling auth/storage, etc.).
You usually don’t need to change anything just to start locally.

## Step 2 — Start Supabase locally

From repo root:

```bash
npx supabase start
```

### What we expect to happen (normal behavior)

First time only:
It will download/pull a bunch of Docker images (can be large).
This is normal and you won’t sit through it every time.

Every time:
It will start containers.
It will print a summary with local URLs + keys.

### What success looks like

At the end you should see something like:

```bash
Studio URL (usually http://127.0.0.1:54323)

Mailpit/Inbucket URL (usually http://127.0.0.1:54324)

Project URL / API (usually http://127.0.0.1:54321)

Database URL (on port 54322)

Auth keys (anon/publishable + service/secret)

Storage endpoint
```

Warnings you might see (usually ok)

```bash
WARN: no files matched pattern: supabase/seed.sql
# Means your config references a seed file that doesn’t exist yet.
# Not fatal for starting. (We can fix later by creating/removing seed config.)

Windows message about Docker daemon exposed / analytics
# Usually not blocking if containers started successfully.
```

### If it doesn’t start

If you see errors like “cannot connect to docker engine”:

Docker Desktop isn’t running, or the engine isn’t reachable yet.

Fix by starting Docker Desktop and retrying npx supabase start.
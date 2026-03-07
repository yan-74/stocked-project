# Google OAuth Setup Guide

> Complete guide for setting up Google OAuth authentication in the Stocked project

---

## Why Google OAuth?

**Problem:** Supabase has a strict email rate limit of **2 emails per hour** for user registration and password resets.

**Solution:** Google OAuth bypasses email verification entirely, allowing unlimited user signups without hitting email rate limits.

---

## Prerequisites

- Access to [Google Cloud Console](https://console.cloud.google.com/)
- Access to [Supabase Dashboard](https://supabase.com/dashboard)
- Admin access to the Stocked project

---

## Part 1: Google Cloud Console Setup

### Step 1: Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click **Select a project** → **New Project**
3. Enter project name: `Stocked` (or any name)
4. Click **Create**

### Step 2: Configure OAuth Consent Screen

1. In the sidebar, go to **APIs & Services → OAuth consent screen**
2. Choose **External** (unless you have a Google Workspace)
3. Click **Create**
4. Fill in required fields:
   - **App name:** `Stocked`
   - **User support email:** Your email
   - **Developer contact:** Your email
5. Click **Save and Continue**
6. Skip **Scopes** (just click **Save and Continue**)
7. Add **Test users** if needed (development only)
8. Click **Save and Continue** → **Back to Dashboard**

### Step 3: Create OAuth 2.0 Client ID

1. Go to **APIs & Services → Credentials**
2. Click **Create Credentials → OAuth 2.0 Client ID**
3. Choose **Application type: Web application**
4. Enter **Name:** `Stocked Web Client`

5. **Add Authorized JavaScript origins:**
   ```
   http://localhost:5173
   ```
   (Add production URL later: `https://your-app.azurewebsites.net`)

6. **Add Authorized redirect URIs:**
   ```
   https://[...].supabase.co/auth/v1/callback
   ```
   
   ⚠️ **Important:** Replace [...] with your actual Supabase project reference ID.
   
   To find yours:
   - Check your `SUPABASE_URL` in `.env` / on Supabase

7. Click **Create**

8. **Copy your credentials:**
   - **Client ID:** `[...].apps.googleusercontent.com`
   - **Client Secret:** `GOCSPX-...`
   
   ⚠️ Keep these safe! You'll need them for Supabase.

---

## Part 2: Supabase Configuration

### Step 4: Enable Google Provider in Supabase

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your **Stocked** project
3. Navigate to **Authentication → Providers**
4. Scroll down and click on **Google**
5. Toggle **Enable Sign in with Google** to **ON**

6. **Paste your Google credentials:**
   - **Client ID:** (from Step 3)
   - **Client Secret:** (from Step 3)

7. **Optional Settings:**
   - **Skip nonce checks:** OFF (keep secure)
   - **Allow users without an email:** OFF (we want emails)

8. Click **Save**

### Step 5: Configure Supabase URL Settings

1. Stay in **Authentication** section
2. Click **URL Configuration** in the sidebar

3. **Set Site URL:**
   ```
   http://localhost:5173
   ```
   (Change to production URL when deploying)

4. **Add Redirect URLs:**
   ```
   http://localhost:5173/*
   http://localhost:5173/reset-password
   ```
   
   Add production URLs when deploying:
   ```
   https://your-app.azurewebsites.net/*
   https://your-app.azurewebsites.net/reset-password
   ```

5. Click **Save**

---

**Last Updated:** March 6, 2026  
**Maintained By:** Stocked Development Team

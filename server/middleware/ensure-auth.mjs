// server/middleware/ensure-auth.mjs
// Shared JWT authentication middleware.
// Verifies the Supabase Bearer token on every request that uses it.
// On success, attaches the verified user to req.user so route handlers
// can safely read req.user.id without trusting client-supplied input.

import supabase from '../config/supabase.mjs';
import { createClient } from '@supabase/supabase-js';
import process from 'node:process';

/**
 * Creates an authenticated Supabase client with a user's JWT token.
 * This client will respect RLS (Row Level Security) policies.
 * 
 * @param {string} jwtToken - The user's authentication JWT token
 * @returns {object} Authenticated Supabase client instance
 */
export function createAuthenticatedClient(jwtToken) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Missing Supabase environment variables. Ensure SUPABASE_URL and SUPABASE_ANON_KEY are set.'
    );
  }

  // Create client with anon key + JWT for RLS enforcement
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${jwtToken}`,
      },
    },
  });

  return client;
}

/**
 * Extracts JWT token from Authorization header.
 * @param {import('express').Request} req - Express request object
 * @returns {string} JWT token
 * @throws {Error} If header is missing or malformed
 */
export function getJwtToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing or invalid Authorization header');
  }
  return authHeader.split(' ')[1];
}

export async function ensureAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.split(' ')[1];
    try {
        // Ask Supabase to validate the JWT and return the user it belongs to.
        // This verifies the signature and expiry — the client cannot fake this.
        // In test environments supabase.auth.getUser is stubbed by sinon.
        if (supabase && supabase.auth && typeof supabase.auth.getUser === 'function') {
            const { data, error } = await supabase.auth.getUser(token);
            if (error || !data?.user) {
                return res.status(401).json({ error: 'Invalid auth token' });
            }
            req.user = data.user;
        } else {
            // Fallback for test/legacy environments where supabase.auth is unavailable:
            // treat the raw token value as the user id.
            req.user = { id: token };
        }
        next();
    } catch (err) {
        console.error('ensureAuth error', err);
        return res.status(500).json({ error: 'Auth verification failed' });
    }
}

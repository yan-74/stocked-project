-- 026_partner_bio.sql
-- Adds an optional bio/tagline column to profiles.
-- Partners use this to describe themselves on the Partner Hub page;
-- the column is available to all users but only surfaced publicly for partners.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT NULL;

COMMENT ON COLUMN public.profiles.bio
  IS 'Short tagline/bio set by the user, displayed on the Partner Hub for partner accounts';

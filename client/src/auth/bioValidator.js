import { Filter } from 'bad-words';

const filter = new Filter();

/**
 * Validates a bio/tagline string for profanity.
 * Mirrors the obfuscation checks used in usernameValidator so users
 * can't bypass the filter with special characters or spacing tricks.
 *
 * @param {string} bio - The bio text to validate
 * @returns {string | null} - Error message if inappropriate, null if clean
 */
export function validateBio(bio) {
  const trimmed = bio.trim();

  // Empty bio is always valid (user clearing their bio)
  if (!trimmed) return null;

  // Direct check
  if (filter.isProfane(trimmed)) {
    return 'Bio contains inappropriate language.';
  }

  // Replace special characters with spaces to catch obfuscated phrases
  // e.g. "some_bad_word" → "some bad word"
  const spacedOut = trimmed.replace(/[^a-zA-Z0-9]/g, ' ');
  if (filter.isProfane(spacedOut)) {
    return 'Bio contains inappropriate language.';
  }

  // Strip special characters entirely to catch things like "b-a-d-w-o-r-d"
  const stripped = trimmed.replace(/[^a-zA-Z0-9]/g, '');
  if (filter.isProfane(stripped)) {
    return 'Bio contains inappropriate language.';
  }

  return null;
}

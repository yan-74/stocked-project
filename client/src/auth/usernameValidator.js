import { Filter } from 'bad-words';

const filter = new Filter();

/**
 * Validates a username for length and profanity
 * @param {string} username - The username to validate
 * @param {number} minLength - Minimum length (default 3)
 * @param {number} maxLength - Maximum length (default 20)
 * @returns {string | null} - Error message if invalid, null if valid
 */
export function validateUsername(username, minLength = 3, maxLength = 20) {
  const trimmed = username.trim();
  
  if (!trimmed || trimmed.length < minLength) {
    return `Username must be at least ${minLength} characters.`;
  }
  
  if (trimmed.length > maxLength) {
    return `Username must be at most ${maxLength} characters.`;
  }
  
  if (filter.isProfane(trimmed)) {
    return 'Username contains inappropriate language.';
  }
  
  return null;
}

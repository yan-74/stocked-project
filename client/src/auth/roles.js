// Canonical role values used across client auth/route guards.
// Keeping these in one module prevents role string drift (e.g., 'Partner' vs 'partner').
export const ACCOUNT_TYPES = {
  REGULAR: 'regular',
  PARTNER: 'partner',
};

const ALLOWED_ACCOUNT_TYPES = new Set(Object.values(ACCOUNT_TYPES));

// Tolerant normalizer for runtime data (API responses, metadata, stale sessions).
// If an unexpected value appears, default to REGULAR so the app fails safely.
export function normalizeAccountType(accountType) {
  const normalized = String(accountType ?? ACCOUNT_TYPES.REGULAR).trim().toLowerCase();
  if (!ALLOWED_ACCOUNT_TYPES.has(normalized)) {
    return ACCOUNT_TYPES.REGULAR;
  }
  return normalized;
}

// Strict normalizer for user-controlled inputs (e.g., registration form).
// Throwing here surfaces invalid selections early instead of silently coercing them.
export function normalizeAccountTypeOrThrow(accountType) {
  const normalized = String(accountType ?? ACCOUNT_TYPES.REGULAR).trim().toLowerCase();
  if (!ALLOWED_ACCOUNT_TYPES.has(normalized)) {
    throw new Error('Unsupported account type. Please choose Regular or Partner.');
  }
  return normalized;
}

// Derive the effective role state from a profile-like object.
// We support both `account_type` and legacy/parallel `is_partner` so old/new data stay compatible.
// If either indicates partner, partner wins to avoid accidentally removing partner access.
export function deriveRoleState(profile) {
  const accountType = normalizeAccountType(profile?.account_type);
  const isPartnerFlag = profile?.is_partner === true || String(profile?.is_partner).toLowerCase() === 'true';
  const isPartner = accountType === ACCOUNT_TYPES.PARTNER || isPartnerFlag;

  return {
    accountType: isPartner ? ACCOUNT_TYPES.PARTNER : ACCOUNT_TYPES.REGULAR,
    isPartner,
  };
}

// Metadata-based fallback used when profile fetch is unavailable.
// This keeps role-aware UI stable during network errors or early session restore.
export function deriveRoleFromUserMetadata(user) {
  return deriveRoleState({
    account_type: user?.user_metadata?.account_type,
    is_partner: user?.user_metadata?.is_partner,
  });
}

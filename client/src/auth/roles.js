export const ACCOUNT_TYPES = {
  REGULAR: 'regular',
  PARTNER: 'partner',
};

const ALLOWED_ACCOUNT_TYPES = new Set(Object.values(ACCOUNT_TYPES));

export function normalizeAccountType(accountType) {
  const normalized = String(accountType ?? ACCOUNT_TYPES.REGULAR).trim().toLowerCase();
  if (!ALLOWED_ACCOUNT_TYPES.has(normalized)) {
    return ACCOUNT_TYPES.REGULAR;
  }
  return normalized;
}

export function normalizeAccountTypeOrThrow(accountType) {
  const normalized = String(accountType ?? ACCOUNT_TYPES.REGULAR).trim().toLowerCase();
  if (!ALLOWED_ACCOUNT_TYPES.has(normalized)) {
    throw new Error('Unsupported account type. Please choose Regular or Partner.');
  }
  return normalized;
}

export function deriveRoleState(profile) {
  const accountType = normalizeAccountType(profile?.account_type);
  const isPartnerFlag = profile?.is_partner === true || String(profile?.is_partner).toLowerCase() === 'true';
  const isPartner = accountType === ACCOUNT_TYPES.PARTNER || isPartnerFlag;

  return {
    accountType: isPartner ? ACCOUNT_TYPES.PARTNER : ACCOUNT_TYPES.REGULAR,
    isPartner,
  };
}

export function deriveRoleFromUserMetadata(user) {
  return deriveRoleState({
    account_type: user?.user_metadata?.account_type,
    is_partner: user?.user_metadata?.is_partner,
  });
}

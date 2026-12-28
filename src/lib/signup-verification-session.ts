let suppressSignupVerificationSession = false;

export function beginSignupVerificationSession() {
  suppressSignupVerificationSession = true;
}

export function endSignupVerificationSession() {
  suppressSignupVerificationSession = false;
}

export function shouldSuppressSignupVerificationSession() {
  return suppressSignupVerificationSession;
}

export const MAX_EMAIL_CHARS = 254;
export const EMAIL = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export function acceptedEmail(email: string): boolean {
  return email.length > 0 && email.length <= MAX_EMAIL_CHARS && EMAIL.test(email);
}

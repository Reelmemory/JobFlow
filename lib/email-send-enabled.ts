/** True when outbound application email is configured (sandbox or production). */
export function isEmailSendEnabled(): boolean {
  const mode = (process.env.MAIL_MODE || 'off').toLowerCase()
  if (mode !== 'sandbox' && mode !== 'live') return false
  if (!process.env.MAILGUN_API_KEY?.trim() || !process.env.MAILGUN_DOMAIN?.trim()) return false
  if (mode === 'live' && process.env.VERCEL_ENV !== 'production') return false
  return true
}
export type ApplyMethod = 'email' | 'portal' | 'unknown'

const PORTAL_HINT =
  /\b(apply (?:on|online|now|here|via)|application form|online application|submit your application|careers page|job board)\b/i

export function classifyApplyMethod(input: {
  applyEmail?: string | null
  url?: string | null
  description?: string
}): ApplyMethod {
  if (input.applyEmail?.trim()) return 'email'
  const url = input.url?.trim()
  if (url && /^https?:\/\//i.test(url) && url !== '#') return 'portal'
  if (PORTAL_HINT.test(input.description || '')) return 'portal'
  return 'unknown'
}

export const APPLY_METHOD_LABEL: Record<ApplyMethod, string> = {
  email: 'Email apply',
  portal: 'Portal apply',
  unknown: 'Apply method unclear',
}
import Link from 'next/link'

type Props = {
  hasResume: boolean
  hasRoles: boolean
  draftCount: number
  portalSubmittedCount: number
}

export function OnboardingChecklist({
  hasResume,
  hasRoles,
  draftCount,
  portalSubmittedCount,
}: Props) {
  const done = hasResume && hasRoles && draftCount > 0 && portalSubmittedCount > 0
  if (done) return null

  const steps = [
    {
      ok: hasResume,
      label: 'Upload a CV on Profile',
      href: '/dashboard/profile',
    },
    {
      ok: hasRoles,
      label: 'Save target roles and locations',
      href: '/dashboard/profile',
    },
    {
      ok: draftCount > 0,
      label: 'Prepare a draft from Job Matches',
      href: '/dashboard/matches',
    },
    {
      ok: portalSubmittedCount > 0,
      label: 'Mark one application submitted on the employer site',
      href: '/dashboard/applications',
    },
  ]

  return (
    <div className="mb-8 rounded-xl border border-stone-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900 mb-1">Getting started</h2>
      <p className="text-sm text-slate-500 mb-4">Portal apply flow — no email domain required.</p>
      <ol className="space-y-2">
        {steps.map((step) => (
          <li key={step.label} className="flex items-start gap-2 text-sm">
            <span
              className={
                step.ok
                  ? 'text-green-600 font-medium'
                  : 'text-slate-400 font-medium'
              }
              aria-hidden
            >
              {step.ok ? '✓' : '○'}
            </span>
            {step.ok ? (
              <span className="text-slate-600">{step.label}</span>
            ) : (
              <Link href={step.href} className="text-teal-700 underline">
                {step.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
import type { ApplyMethod } from '@/lib/apply-method'
import { APPLY_METHOD_LABEL } from '@/lib/apply-method'
import clsx from 'clsx'

const STYLE: Record<ApplyMethod, string> = {
  email: 'bg-green-50 text-green-800 ring-green-200',
  portal: 'bg-slate-100 text-slate-700 ring-slate-200',
  unknown: 'bg-amber-50 text-amber-900 ring-amber-200',
}

export function ApplyMethodBadge({ method }: { method: ApplyMethod }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        STYLE[method],
      )}
    >
      {APPLY_METHOD_LABEL[method]}
    </span>
  )
}
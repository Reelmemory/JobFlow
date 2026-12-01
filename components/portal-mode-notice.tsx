import Link from 'next/link'
import { isEmailSendEnabled } from '@/lib/email-send-enabled'

export function PortalModeNotice({ className = '' }: { className?: string }) {
  if (isEmailSendEnabled()) return null
  return (
    <div
      className={`mb-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950 ${className}`}
      role="status"
    >
      <strong className="font-medium">Portal apply mode.</strong> Prepare drafts with Grok, apply on
      employer sites, then mark submitted on{' '}
      <Link href="/dashboard/applications" className="underline font-medium">
        Applications
      </Link>
      . Email send and inbox arrive after your domain and Mailgun are configured.
    </div>
  )
}
import { PortalModeNotice } from '@/components/portal-mode-notice'
import { isEmailSendEnabled } from '@/lib/email-send-enabled'
import { InboxClient } from './inbox-client'

export default function InboxPage() {
  const mailEnabled = isEmailSendEnabled()
  return (
    <div>
      {!mailEnabled ? (
        <>
          <h1 className="text-2xl font-bold mb-2 sm:text-3xl">Inbox</h1>
          <PortalModeNotice />
          <p className="text-sm text-slate-600">
            You can still open this page later. Existing messages remain in the database when mail is
            enabled.
          </p>
        </>
      ) : (
        <InboxClient />
      )}
    </div>
  )
}
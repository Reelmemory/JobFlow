import { startOfDay } from '@/lib/dispatch'
import Link from 'next/link'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { PortalModeNotice } from '@/components/portal-mode-notice'
import { OnboardingChecklist } from '@/components/onboarding-checklist'
import { isEmailSendEnabled } from '@/lib/email-send-enabled'

export default async function DashboardPage() {
  const { userId: clerkId } = await auth()
  if (!clerkId) {
    return null
  }

  const mailEnabled = isEmailSendEnabled()
  const user = await prisma.user.findUnique({
    where: { clerkId },
    include: {
      profile: true,
      applications: {
        orderBy: { appliedAt: 'desc' },
        take: 5,
      },
    },
  })

  const applications = user?.applications ?? []
  const owner = { user: { clerkId } }
  const day = { gte: startOfDay() }
  const [portalToday, emailToday, failed, attention, replies, draftCount, portalSubmittedTotal] =
    await Promise.all([
      prisma.application.count({
        where: { ...owner, submittedAt: day, source: 'portal' },
      }),
      mailEnabled
        ? prisma.application.count({
            where: {
              ...owner,
              submittedAt: day,
              NOT: { source: 'portal' },
            },
          })
        : Promise.resolve(0),
      mailEnabled
        ? prisma.application.count({ where: { ...owner, failedAt: day } })
        : Promise.resolve(0),
      prisma.application.count({
        where: { ...owner, delivery: 'draft', reviewReason: { not: null } },
      }),
      prisma.email.count({ where: { ...owner, direction: 'inbound', isRead: false } }),
      prisma.application.count({
        where: { ...owner, coverLetter: { not: '' } },
      }),
      prisma.application.count({
        where: { ...owner, source: 'portal', submittedAt: { not: null } },
      }),
    ])
  const hasResume = Boolean(user?.profile?.currentResumeId)
  const hasRoles = Boolean(user?.profile?.targetRoles.length)

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2 sm:text-3xl">Dashboard</h1>
      <PortalModeNotice />
      {user?.draftHunt ? (
        <p className="mb-4">
          Daily draft slots used today (UTC) ·{' '}
          {user.draftDay === new Date().toISOString().slice(0, 10) ? user.draftCount : 0} of{' '}
          {user.dailyQuota}.{' '}
          <Link className="text-teal-700 underline" href="/dashboard/applications?review=1">
            Review drafts
          </Link>
        </p>
      ) : (
        !user?.autoHunt && (
          <Link className="text-teal-700 underline" href="/dashboard/profile">
            Set up daily drafts
          </Link>
        )
      )}
      {mailEnabled && (
        <p className="text-slate-600 mb-6">
          <Link href="/dashboard/inbox">{replies} unread inbox messages</Link>
        </p>
      )}
      {!mailEnabled && <div className="mb-6" />}

      <OnboardingChecklist
        hasResume={hasResume}
        hasRoles={hasRoles}
        draftCount={draftCount}
        portalSubmittedCount={portalSubmittedTotal}
      />

      {!hasResume && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900">
          Upload your resume on{' '}
          <Link href="/dashboard/profile" className="font-medium underline">
            Profile
          </Link>{' '}
          to unlock better match scores and cover letters.
        </div>
      )}

      <div
        className={`grid grid-cols-1 gap-4 mb-8 ${mailEnabled ? 'md:grid-cols-3' : 'sm:grid-cols-2'}`}
      >
        <div className="bg-white p-6 rounded-xl border shadow-sm">
          <div className="text-2xl font-bold text-green-600">{portalToday}</div>
          <div className="text-sm text-slate-500">
            {mailEnabled ? 'Marked on site today (UTC)' : 'Submitted via portal today (UTC)'}
          </div>
        </div>
        {mailEnabled && (
          <>
            <div className="bg-white p-6 rounded-xl border shadow-sm">
              <div className="text-2xl font-bold text-green-600">{emailToday}</div>
              <div className="text-sm text-slate-500">Emailed today (UTC)</div>
            </div>
            <div className="bg-white p-6 rounded-xl border shadow-sm">
              <div className="text-2xl font-bold text-amber-600">{failed}</div>
              <div className="text-sm text-slate-500">Failed today (UTC)</div>
            </div>
          </>
        )}
        <div className="bg-white p-6 rounded-xl border shadow-sm">
          <div className="text-2xl font-bold text-teal-600">{attention}</div>
          <div className="text-sm text-slate-500">
            <Link href="/dashboard/applications?review=1">Need your review</Link>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-8">
        <Link
          href="/dashboard/matches"
          className="bg-teal-600 text-white px-5 py-2.5 rounded-lg text-sm hover:bg-teal-700"
        >
          Browse matches
        </Link>
        <Link
          href="/dashboard/applications"
          className="border border-slate-300 bg-white px-5 py-2.5 rounded-lg text-sm hover:bg-slate-50"
        >
          View all applications
        </Link>
      </div>

      <div className="bg-white p-6 rounded-xl border">
        <h2 className="font-semibold mb-4">Recent applications</h2>
        {applications.length === 0 ? (
          <p className="text-slate-500">
            No activity yet. Start on{' '}
            <Link href="/dashboard/matches" className="text-teal-600 underline">
              Job Matches
            </Link>
            .
          </p>
        ) : (
          <ul className="divide-y">
            {applications.map((app) => (
              <li key={app.id} className="py-3 flex justify-between gap-4 items-start">
                <div>
                  <Link
                    href={'/dashboard/applications#app-' + app.id}
                    className="font-medium text-teal-800 hover:underline"
                  >
                    {app.title}
                  </Link>
                  <p className="text-sm text-slate-500">
                    {app.company} · {new Date(app.appliedAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-xs capitalize px-2 py-1 rounded-full bg-slate-100 text-slate-600 shrink-0">
                  {app.source === 'portal' ? 'portal' : app.delivery}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

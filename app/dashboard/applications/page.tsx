import { reviewVersion } from '@/lib/listing-version'
import Link from 'next/link'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { applicationAction } from './actions'
import { StatusSelect } from '@/components/status-select'
import { ApplyMethodBadge } from '@/components/apply-method-badge'
import { CopyLetterButton } from '@/components/copy-letter-button'
import { classifyApplyMethod } from '@/lib/apply-method'
import { isEmailSendEnabled } from '@/lib/email-send-enabled'
import { PortalModeNotice } from '@/components/portal-mode-notice'

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; review?: string }>
}) {
  const { userId: clerkId } = await auth.protect()
  const mailEnabled = isEmailSendEnabled()
  const params = await searchParams
  const apps = await prisma.application.findMany({
    where: {
      user: { clerkId },
      ...(params.review ? { delivery: 'draft', reviewReason: { not: null } } : {}),
    },
    include: { job: { select: { description: true, url: true } } },
    orderBy: { appliedAt: 'desc' },
  })
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Applications</h1>
      <PortalModeNotice className="mb-4" />
      <div className="flex gap-4 text-teal-700 underline mb-5">
        <Link href="/dashboard/applications">All applications</Link>
        <Link href="?review=1">Needs review</Link>
      </div>
      {params.message && (
        <p role="status" className="rounded border bg-white p-3 mb-4">
          {params.message}
        </p>
      )}
      {!apps.length && (
        <p className="text-slate-600">
          No applications yet.{' '}
          <Link href="/dashboard/matches" className="text-teal-700 underline">
            Prepare a draft from Job Matches
          </Link>
          .
        </p>
      )}
      {apps.map((a) => {
        const applyMethod = classifyApplyMethod({
          applyEmail: a.applyEmail,
          url: a.jobUrl || a.job?.url,
          description: a.job?.description,
        })
        const listingUrl = (a.jobUrl || a.job?.url || '').match(/^https?:\/\//i)
          ? a.jobUrl || a.job?.url
          : null
        const portalAssist = listingUrl && a.delivery === 'draft' && !a.submittedAt
        return (
          <article
            id={'app-' + a.id}
            key={a.id}
            className="bg-white rounded-xl border p-5 mb-3 space-y-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">
                {a.title} · {a.company}
              </h2>
              <ApplyMethodBadge method={applyMethod} />
            </div>
            <p className="text-sm capitalize">
              {a.delivery} · {a.source}
            </p>
            {a.reviewReason && <p className="text-sm text-amber-800">{a.reviewReason}</p>}
            {a.applyEmail && <p className="text-sm">Application address · {a.applyEmail}</p>}
            <div className="flex gap-4 text-sm text-teal-700">
              {(a.jobUrl || a.notes)?.match(/^https?:\/\//i) && (
                <a href={a.jobUrl || a.notes || undefined} target="_blank" rel="noreferrer">
                  Original listing
                </a>
              )}
              {a.resumeId && (
                <a href={'/api/profile/resume?version=' + a.resumeId}>Download attached CV</a>
              )}
            </div>
            {a.coverLetter && (
              <details>
                <summary>Review cover letter</summary>
                <p className="mt-2 whitespace-pre-wrap text-sm">{a.coverLetter}</p>
              </details>
            )}
            {a.delivery === 'draft' && (
              <details>
                <summary>Edit letter</summary>
                <form action={applicationAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="reviewed" value={reviewVersion(a)} />
                  <textarea
                    key={reviewVersion(a)}
                    aria-label="Cover letter"
                    name="letter"
                    required
                    maxLength={5000}
                    rows={9}
                    defaultValue={a.coverLetter}
                    className="w-full border rounded p-3 text-sm"
                  />
                  <button name="action" value="edit" className="text-teal-700 underline">
                    Save letter for manual review
                  </button>
                </form>
              </details>
            )}
            {a.submittedAt && <StatusSelect id={a.id} current={a.status} />}
            {portalAssist && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <p className="text-sm text-slate-700">
                  If the employer accepts portal applications, submit on their site before marking
                  it here.
                </p>
                <div className="flex flex-wrap gap-2">
                  {a.coverLetter && <CopyLetterButton text={a.coverLetter} />}
                  <a
                    href={listingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded bg-teal-600 px-3 py-1.5 text-sm text-white hover:bg-teal-700"
                  >
                    Open apply page
                  </a>
                </div>
              </div>
            )}
            <form action={applicationAction} className="flex flex-wrap gap-3 items-center">
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="reviewed" value={reviewVersion(a)} />
              {a.delivery === 'draft' && a.jobId && (
                <button className="text-teal-700" name="action" value="prepare">
                  Regenerate with current CV (replaces letter)
                </button>
              )}
              {mailEnabled &&
                a.coverLetter &&
                a.resumeId &&
                a.applyEmail &&
                ['draft', 'failed'].includes(a.delivery) && (
                  <button
                    name="action"
                    value="send"
                    type="submit"
                    className="rounded bg-teal-600 px-4 py-2 text-sm text-white"
                  >
                    Send reviewed application
                  </button>
                )}
              {portalAssist && (
                <button
                  name="action"
                  value="mark-portal"
                  type="submit"
                  className="rounded border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-50"
                >
                  Mark submitted on site
                </button>
              )}
              {a.delivery === 'queued' && (
                <button name="action" value="check" className="text-teal-700">
                  Check provider status
                </button>
              )}
            </form>
          </article>
        )
      })}
    </div>
  )
}

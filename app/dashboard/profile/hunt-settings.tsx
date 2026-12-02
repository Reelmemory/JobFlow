import { redirect } from 'next/navigation'
import { MAX_DAILY_DRAFTS, runDailyDrafts } from '@/lib/daily-drafts'
import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getOrCreateUser } from '@/lib/clerk-user'
import { isEmailSendEnabled } from '@/lib/email-send-enabled'

async function configure(form: FormData) {
  'use server'
  const { userId: clerkId } = await auth.protect()
  const user = await getOrCreateUser(clerkId)
  if (form.get('mode') === 'run') {
    const count = await runDailyDrafts(user.id)
    revalidatePath('/dashboard')
    revalidatePath('/dashboard/applications')
    const message = count
      ? 'New daily drafts for review: ' + count
      : 'No new drafts. Check your cap and preferences or browse Job Matches.'
    redirect('/dashboard/applications?review=1&message=' + encodeURIComponent(message))
  }
  if (form.get('mode') === 'pause')
    await prisma.user.update({
      where: { id: user.id },
      data: { autoHunt: false, draftHunt: false },
    })
  else {
    const cap = Number(form.get('cap')),
      resumeId = String(form.get('cv'))
    const email = form.get('email') === 'yes'
    if (email && !isEmailSendEnabled())
      throw new Error('Auto-Hunt needs email sending. Configure your domain and Mailgun first.')
    if (!Number.isInteger(cap) || cap < 1 || cap > (email ? 100 : MAX_DAILY_DRAFTS))
      throw new Error('Choose a valid daily cap.')
    await prisma.resume.findFirstOrThrow({
      where: { id: resumeId, userId: user.id },
      select: { id: true },
    })
    await prisma.user.update({
      where: { id: user.id },
      data: { autoHunt: email, draftHunt: !email, dailyQuota: cap, huntResumeId: resumeId },
    })
  }
  revalidatePath('/dashboard/profile')
}

export async function HuntSettings({ clerkId }: { clerkId: string }) {
  const mailEnabled = isEmailSendEnabled()
  const user = await prisma.user.findUnique({
    where: { clerkId },
    include: {
      resumes: {
        orderBy: { createdAt: 'desc' },
        select: { id: true, filename: true, createdAt: true },
      },
    },
  })
  return (
    <section className="mt-6 max-w-2xl rounded-xl bg-white border p-5 space-y-3">
      <h2 className="font-semibold">
        Auto-Hunt · {user?.draftHunt ? 'Daily drafts' : user?.autoHunt ? 'Email mode' : 'Paused'}
      </h2>
      <p className="text-sm">
        Daily drafts use your saved roles, locations and selected CV. Review the letter and submit
        on the employer site yourself. The scheduled search runs around 8 am Lagos time. Pausing
        stops new drafts. Work already started can finish.
      </p>
      {!user?.resumes.length && <p>Upload a CV to enable daily drafts.</p>}
      <form action={configure} className="flex flex-wrap items-end gap-3">
        <label className="text-sm min-w-0 max-w-full">
          CV version
          <select
            required
            name="cv"
            defaultValue={user?.huntResumeId || user?.resumes[0]?.id}
            className="block max-w-full rounded border p-2"
          >
            {user?.resumes.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {cv.filename} · {cv.createdAt.toISOString().slice(0, 16)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Daily cap (UTC, up to 5 drafts)
          <input
            className="block w-20 rounded border p-2"
            name="cap"
            type="number"
            min="1"
            max={mailEnabled ? 100 : MAX_DAILY_DRAFTS}
            required
            defaultValue={Math.min(user?.dailyQuota ?? 3, mailEnabled ? 100 : MAX_DAILY_DRAFTS)}
          />
        </label>
        {mailEnabled && (
          <label className="text-sm">
            <input type="checkbox" name="email" value="yes" defaultChecked={user?.autoHunt} />{' '}
            Switch to automatic email applications (cap applies to sends)
          </label>
        )}
        <button
          disabled={!user?.resumes.length}
          className="rounded bg-teal-600 text-white px-4 py-2 disabled:opacity-50"
        >
          {user?.autoHunt || user?.draftHunt
            ? 'Save Auto-Hunt'
            : mailEnabled
              ? 'Enable Auto-Hunt'
              : 'Enable daily drafts'}
        </button>
      </form>
      {user?.autoHunt && !mailEnabled && (
        <p className="text-sm text-amber-800">
          Auto-Hunt is still marked enabled, but the daily cron will not send until email is
          configured. Pause below to avoid confusion.
        </p>
      )}
      {(user?.autoHunt || user?.draftHunt) && (
        <form action={configure} className="flex flex-wrap gap-4">
          {user.draftHunt && (
            <button name="mode" value="run" className="text-teal-700 underline">
              Run now within today’s cap
            </button>
          )}
          <button name="mode" value="pause" className="underline">
            Pause Auto-Hunt
          </button>
        </form>
      )}
    </section>
  )
}

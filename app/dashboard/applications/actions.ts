'use server'

import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { reviewVersion } from '@/lib/listing-version'
import { dispatch } from '@/lib/dispatch'
import { prepareDraft } from '@/lib/drafts'
import { isEmailSendEnabled } from '@/lib/email-send-enabled'

export async function applicationAction(form: FormData) {
  const { userId: clerkId } = await auth.protect()
  const user = await prisma.user.findUniqueOrThrow({ where: { clerkId } })
  const app = await prisma.application.findFirstOrThrow({
    where: { id: String(form.get('id')), userId: user.id },
  })
  let message = 'Draft updated.'
  const unchanged = {
    id: app.id,
    userId: user.id,
    delivery: 'draft',
    submittedAt: null,
    coverLetter: app.coverLetter,
    resumeId: app.resumeId,
    listingVersion: app.listingVersion,
  }
  if (form.get('reviewed') !== reviewVersion(app)) message = 'Draft changed. Review it again.'
  else if (form.get('action') === 'edit') {
    const letter = String(form.get('letter') || '').trim()
    if (!letter || letter.length > 5000) message = 'Enter a letter of up to 5,000 characters.'
    else {
      const saved = await prisma.application.updateMany({
        where: unchanged,
        data: { coverLetter: letter, source: 'manual' },
      })
      message = saved.count ? 'Letter saved.' : 'Draft changed. Review it again.'
    }
  } else if (form.get('action') === 'prepare' && app.jobId) {
    const updated = await prepareDraft(user.id, app.jobId, false, true)
    if (updated.coverLetter === app.coverLetter)
      message = 'Letter unchanged. Check the provider or edit the draft.'
  } else if (form.get('action') === 'mark-portal') {
    if (!/^https?:\/\//i.test(app.jobUrl || '')) message = 'No employer apply link on file.'
    else {
      const saved = await prisma.application.updateMany({
        where: unchanged,
        data: {
          submittedAt: new Date(),
          status: 'applied',
          delivery: 'submitted',
          source: 'portal',
          reviewReason: null,
        },
      })
      message = saved.count
        ? 'Recorded your submission on the employer site.'
        : 'Already submitted or draft changed.'
    }
  } else if (form.get('action') === 'send' || form.get('action') === 'check') {
    if (form.get('action') === 'send' && !isEmailSendEnabled())
      message = 'Email sending is not configured yet.'
    else
      message =
        (await dispatch(user.id, app.id, false, String(form.get('reviewed') || 'unreviewed'))) ||
        'Review application.'
  } else message = 'No action selected.'
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/applications')
  redirect('/dashboard/applications?message=' + encodeURIComponent(message) + '#app-' + app.id)
}

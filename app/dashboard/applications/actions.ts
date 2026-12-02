'use server'

import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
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
  if (form.get('action') === 'prepare' && app.jobId)
    await prepareDraft(user.id, app.jobId, false, true)
  else if (form.get('action') === 'mark-portal') {
    const listingUrl = app.jobUrl || ''
    if (app.applyEmail)
      message = isEmailSendEnabled()
        ? 'This listing uses email apply. Use Send instead.'
        : 'This listing has an email address. Configure mail later or apply on the original posting.'
    else if (!/^https?:\/\//i.test(listingUrl))
      message = 'No employer apply link on file.'
    else if (app.submittedAt && ['submitted', 'queued', 'delivered'].includes(app.delivery))
      message = 'Already marked as submitted.'
    else {
      await prisma.application.update({
        where: { id: app.id },
        data: {
          submittedAt: new Date(),
          status: 'applied',
          delivery: 'submitted',
          source: 'portal',
        },
      })
      message = 'Marked as submitted on the employer site.'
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

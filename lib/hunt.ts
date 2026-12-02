import { runDailyDrafts } from './daily-drafts'
import { prisma } from './prisma'
import { discover } from './discovery'
import { prepareDraft } from './drafts'
import { dispatch, reconcile, reconciliationCutoff } from './dispatch'
import { isEmailSendEnabled } from './email-send-enabled'

export async function runHunt() {
  const mail = isEmailSendEnabled()
  const pending = mail
    ? await prisma.application.findMany({
        where: {
          delivery: 'queued',
          attemptedAt: { lte: reconciliationCutoff() },
          attemptKey: { not: null },
        },
        select: { attemptKey: true },
      })
    : []
  let errors = 0
  for (const item of pending) {
    try {
      await reconcile(item.attemptKey!)
    } catch (error) {
      console.error(
        'Auto-Hunt operation failed',
        error instanceof Error ? error.name : 'Unknown error',
      )
      errors++
    }
  }
  const users = await prisma.user.findMany({
    where: {
      OR: mail ? [{ draftHunt: true }, { autoHunt: true }] : [{ draftHunt: true }],
      huntResumeId: { not: null },
    },
    include: { profile: true },
  })
  let processed = 0
  for (const user of users) {
    try {
      if (user.draftHunt) {
        processed += await runDailyDrafts(user.id)
        continue
      }
      const matches = await discover(user.profile, user.clerkId)
      for (const job of matches) {
        try {
          const app = await prepareDraft(user.id, job.id, true)
          if (!app.reviewReason && ['draft', 'failed'].includes(app.delivery))
            await dispatch(user.id, app.id, true)
          processed++
        } catch (error) {
          console.error(
            'Auto-Hunt operation failed',
            error instanceof Error ? error.name : 'Unknown error',
          )
          errors++
        }
      }
    } catch (error) {
      console.error(
        'Auto-Hunt operation failed',
        error instanceof Error ? error.name : 'Unknown error',
      )
      errors++
    }
  }
  return { accounts: users.length, processed, errors }
}

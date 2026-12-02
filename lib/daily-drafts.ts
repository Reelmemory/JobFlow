import { prisma } from './prisma'
import { assess, discover } from './discovery'
import { prepareDraft } from './drafts'
import { jobFingerprint } from './job-fingerprint'

export const MAX_DAILY_DRAFTS = 5
const today = () => new Date().toISOString().slice(0, 10)

// Claim the slot and a recoverable draft together before calling a paid provider.
async function reserve(userId: string, resumeId: string, jobId: string) {
  return prisma.$transaction(async (tx) => {
    // This conditional write locks the owner's row against other runs and pauses.
    const locked = await tx.user.updateMany({
      where: { id: userId, draftHunt: true, autoHunt: false, huntResumeId: resumeId },
      data: { draftCount: { increment: 0 } },
    })
    if (!locked.count) return 'stop'
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      include: { profile: true },
    })
    const draftDay = today()
    const count = user.draftDay === draftDay ? user.draftCount : 0
    if (count >= Math.min(user.dailyQuota, MAX_DAILY_DRAFTS)) return 'stop'
    const job = await tx.job.findUniqueOrThrow({ where: { id: jobId } })
    if (
      !job.fingerprint ||
      (job.expiresAt && job.expiresAt <= new Date()) ||
      !assess(job, user.profile)?.dailyCandidate
    )
      return 'skip'
    const created = await tx.application.createMany({
      data: [
        {
          userId,
          jobId,
          resumeId,
          fingerprint: job.fingerprint,
          title: job.title,
          company: job.company,
          jobUrl: job.url,
          source: 'daily-draft',
          coverLetter: '',
          reviewReason: 'Preparing your daily draft. If interrupted, retry preparation.',
        },
      ],
      skipDuplicates: true,
    })
    if (!created.count) return 'skip'
    await tx.user.update({ where: { id: userId }, data: { draftDay, draftCount: count + 1 } })
    return 'claimed'
  })
}

export async function runDailyDrafts(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { profile: true },
  })
  const resumeId = user.huntResumeId
  const limit =
    Math.min(user.dailyQuota, MAX_DAILY_DRAFTS) - (user.draftDay === today() ? user.draftCount : 0)
  if (!user.draftHunt || user.autoHunt || !resumeId || limit <= 0) return 0
  const cv = await prisma.resume.findFirstOrThrow({
    where: { id: resumeId, userId },
    select: { text: true },
  })
  const existing = await prisma.application.findMany({
    where: { userId },
    select: { fingerprint: true, title: true, company: true },
  })
  const seen = new Set(existing.map((a) => a.fingerprint || jobFingerprint(a.title, a.company)))
  const profile = user.profile && { ...user.profile, resumeText: cv.text }
  const matches = await discover(profile, user.clerkId, { seen, limit })
  let processed = 0
  for (const job of matches) {
    const result = await reserve(userId, resumeId, job.id)
    if (result === 'stop') break
    if (result === 'skip') continue
    await prepareDraft(userId, job.id, false, false, resumeId)
    processed++
  }
  return processed
}

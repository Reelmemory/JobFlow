import { listingVersion } from './listing-version'
import { sandboxListing } from './sandbox-listing'
import { prisma } from './prisma'
import { assess } from './discovery'
import { generateCoverLetter } from './ai'
import { localDraft } from './local-draft'

export async function prepareDraft(
  userId: string,
  jobId: string,
  automatic = false,
  regenerate = false,
  pinnedDailyCV?: string,
) {
  const [user, job] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true } }),
    prisma.job.findUniqueOrThrow({ where: { id: jobId } }),
  ])
  if (!job.fingerprint || (job.expiresAt && job.expiresAt <= new Date()))
    throw new Error('Listing expired or unavailable.')
  if (job.source === 'sandbox' && !sandboxListing(user.clerkId))
    throw new Error('Fixture unavailable.')
  const previous = await prisma.application.findFirst({
    where: {
      userId,
      OR: [
        { fingerprint: job.fingerprint },
        {
          title: { equals: job.title, mode: 'insensitive' },
          company: { equals: job.company, mode: 'insensitive' },
        },
      ],
    },
  })
  const version = listingVersion(job)
  const fit = assess(job, user.profile)
  const resumeId = pinnedDailyCV ?? (automatic ? user.huntResumeId : user.profile?.currentResumeId)
  if (previous) {
    if (pinnedDailyCV && (previous.source !== 'daily-draft' || previous.coverLetter))
      return previous
    if (
      previous.delivery !== 'draft' ||
      !previous.fingerprint ||
      (automatic && previous.source !== 'auto-hunt')
    )
      return previous
    if (
      !regenerate &&
      previous.coverLetter &&
      previous.listingVersion === version &&
      (!automatic || previous.resumeId === resumeId)
    )
      return previous
  }
  const cv =
    resumeId &&
    (await prisma.resume.findFirst({ where: { id: resumeId, userId }, select: { text: true } }))
  const reasons = fit?.needsReview ? [fit.reason] : []
  if (pinnedDailyCV) reasons.push('Daily draft. Review and apply yourself.')
  if (!fit) reasons.push('Listing is outside the saved preferences.')
  let coverLetter = ''
  if (!cv) reasons.push('Upload and select a CV.')
  else if (!job.description.trim()) reasons.push('The listing has no description.')
  else {
    try {
      const result = await generateCoverLetter({
        resumeText: cv.text,
        jobTitle: job.title,
        company: job.company,
        jobDescription: job.description,
      })
      coverLetter = result.letter
      reasons.push(...result.missing)
    } catch (error) {
      if (previous?.coverLetter) return previous
      const status = error && typeof error === 'object' && 'status' in error ? error.status : null
      coverLetter = localDraft(cv.text, job)
      reasons.push(
        (status === 402
          ? 'AI provider requires billing.'
          : typeof status === 'number'
            ? 'AI provider returned HTTP ' + status + '.'
            : 'AI drafting unavailable or output invalid.') +
          ' Local starter letter. Check the CV excerpt, add relevant details and verify all requirements, or retry.',
      )
    }
  }
  const data = {
    jobId,
    title: job.title,
    company: job.company,
    jobUrl: job.url,
    listingVersion: version,
    resumeId: resumeId || null,
    coverLetter,
    applyEmail: fit?.applyEmail,
    reviewReason: reasons.join(' ') || null,
    source: pinnedDailyCV ? 'daily-draft' : automatic ? 'auto-hunt' : 'manual',
  }
  const key = { userId, fingerprint: job.fingerprint }
  await prisma.application.createMany({ data: [{ ...key, ...data }], skipDuplicates: true })
  if (previous) {
    await prisma.application.updateMany({
      where: {
        ...key,
        delivery: 'draft',
        source: previous.source,
        resumeId: previous.resumeId,
        listingVersion: previous.listingVersion,
        coverLetter: previous.coverLetter,
      },
      data,
    })
  }
  return prisma.application.findUniqueOrThrow({ where: { userId_fingerprint: key } })
}

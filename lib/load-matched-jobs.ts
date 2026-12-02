import { prisma } from './prisma'
import { discoverWithMeta } from './discovery'
import { getOrCreateUser } from './clerk-user'
import { jobFingerprint } from './job-fingerprint'

export async function loadMatchedJobs(clerkId: string) {
  const user = await getOrCreateUser(clerkId)
  const { matches, fetchedTotal, sources } = await discoverWithMeta(user.profile, user.clerkId)
  const apps = await prisma.application.findMany({
    where: { userId: user.id },
    select: { title: true, company: true },
  })
  const tracked = new Set(apps.map((a) => jobFingerprint(a.title, a.company)))
  const jobs = matches.map((j) => ({
    ...j,
    applied: tracked.has(jobFingerprint(j.title, j.company)),
  }))
  return {
    jobs,
    count: jobs.length,
    fetchedTotal,
    sources,
    hasResume: Boolean(user.profile?.currentResumeId),
    profileComplete: Boolean(user.profile?.targetRoles.length),
    appliedCount: apps.length,
    dbWarning: undefined,
    error: undefined,
  }
}

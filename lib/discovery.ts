import { sandboxListing } from './sandbox-listing'
import type { Profile } from '@prisma/client'
import { prisma } from './prisma'
import { DEFAULT_ROLES } from './preferences'
import { countJobsBySource, fetchAllJobs, type JobSource } from './jobs'
import { jobFingerprint } from './job-fingerprint'
import { extractApplyEmail } from './extract-apply-email'
import { scoreJobForProfile } from './match'
import { classifyApplyMethod } from './apply-method'

type Listing = Pick<JobSource, 'title' | 'company' | 'location' | 'description' | 'remote' | 'url'>
const SKIP_ROLE_WORDS = new Set(['junior', 'entry', 'level', 'computing', 'and', 'the', 'a', 'or'])
const PROGRAM_TITLE =
  /\b(intern(ship)?s?|graduate trainee|management trainee|trainee program(?:me)?|graduate program(?:me)?|graduate scheme|industrial training|siwes|nysc|attachment|fresher|fresh graduate|early career|campus hire|young professional|entry level graduate)\b/i
const SEEKS_PROGRAMS =
  /\b(intern(ship)?|graduate trainee|trainee program|graduate program|management trainee|fresher|nysc|attachment|cloud internship|cloud training)\b/i
const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/helpdesk/g, 'help desk')
    .replace(/internship/g, 'intern')
    .match(/[a-z0-9]+/g) || []

function roleCoreTerms(role: string) {
  const terms = words(role)
  const core = terms.filter((w) => !SKIP_ROLE_WORDS.has(w))
  return core.length ? core : terms
}

function matchesSavedRole(roles: string[], job: Listing): string | null {
  const title = words(job.title)
  const blob = words(`${job.title} ${job.description.slice(0, 6000)}`)
  for (const r of roles) {
    const core = roleCoreTerms(r)
    if (!core.length) continue
    const inTitle = core.filter((w) => title.includes(w)).length
    const inBlob = core.filter((w) => blob.includes(w)).length
    if (inTitle === core.length) return r
    const needInTitle = Math.max(1, Math.ceil(core.length / 2))
    if (inTitle >= needInTitle && inBlob === core.length) return r
  }
  return null
}

function relatedRoleMatch(roles: string[], job: Listing): string | null {
  const roleText = roles.join(' ')
  const titleBlob = `${job.title} ${job.description.slice(0, 4000)}`
  if (
    roles.some((r) => /\b(it support|help ?desk)\b/i.test(r)) &&
    /\b(ict|it officer|it technician|desktop support|technical support|service desk|systems admin)\b/i.test(
      job.title,
    ) &&
    /\b(support|troubleshoot\w*|help ?desk|service desk)\b/i.test(job.description)
  ) {
    return 'Related IT support'
  }
  if (
    /\b(software|engineer|developer|frontend|backend|full[- ]?stack|cloud|devops|data|analyst)\b/i.test(
      roleText,
    ) &&
    /\b(software|engineer|developer|frontend|backend|full[- ]?stack|cloud|devops|sre|platform)\b/i.test(
      job.title,
    ) &&
    /\b(develop|engineer|typescript|python|react|api|infrastructure)\b/i.test(titleBlob)
  ) {
    return 'Related technology role'
  }
  if (SEEKS_PROGRAMS.test(roleText) && PROGRAM_TITLE.test(titleBlob)) {
    return 'Internship or graduate trainee programme'
  }
  if (
    /\b(intern(ship)?|trainee|graduate)\b/i.test(roleText) &&
    /\b(intern(ship)?|trainee|graduate|entry.level|early career)\b/i.test(titleBlob)
  ) {
    return 'Related early-career role'
  }
  return null
}

export function assess(job: Listing, profile: Profile | null) {
  const roles = profile?.targetRoles.length ? profile.targetRoles : DEFAULT_ROLES
  const role = matchesSavedRole(roles, job)
  const related = !role ? relatedRoleMatch(roles, job) : null
  if (
    (!role && !related) ||
    profile?.blacklist.some((b) => job.company.toLowerCase().includes(b.toLowerCase())) ||
    (profile?.remoteOnly && !job.remote)
  )
    return null
  const country = profile?.country || 'Nigeria'
  const location = job.location.toLowerCase().trim()
  const locations = (profile?.locations.length ? profile.locations : [country, 'Remote']).map((l) =>
    l.toLowerCase(),
  )
  const remoteLocationOpen =
    !location ||
    location === 'unspecified' ||
    location.includes(country.toLowerCase()) ||
    /^(worldwide|anywhere|global|worldwide remote)$/i.test(location)
  const locationFits = job.remote
    ? (profile?.remoteOnly ||
        locations.includes('remote') ||
        locations.includes(country.toLowerCase())) && remoteLocationOpen
    : locations.some(
        (l) =>
          l !== 'remote' &&
          (location.includes(l) ||
            (l === country.toLowerCase() && /\bnigeria\b/i.test(location + ' ' + job.company))),
      )
  const reasons: string[] = []
  if (related) reasons.push(`${related}. Review the title and responsibilities.`)
  if (
    !locationFits ||
    /\b(?:excluding|except|outside|only)\b/i.test(location) ||
    /\b(?:reside|resident|work authori[sz]ation|citizen|based in|only applicants|located in|must live|residency|only candidates|(?:US|UK|EU|USA)[- ]only|excluding|except)\b/i.test(
      job.description,
    )
  )
    reasons.push('Confirm location and work eligibility for ' + country + '.')
  const years = Array.from(
    job.description.matchAll(/\b(\d+)(?:\s*[-–]\s*\d+|\+)?\s*years?\b/gi),
    (m) => Number(m[1]),
  )
  const earlyCareerListing = PROGRAM_TITLE.test(job.title + ' ' + job.description.slice(0, 3000))
  if (
    years.some((y) => y > (profile?.experienceYears || 0)) ||
    (!earlyCareerListing && /\b(senior|lead|manager|principal)\b/i.test(job.title))
  )
    reasons.push('Experience requirement needs review.')
  if (
    !years.length &&
    !earlyCareerListing &&
    !/\b(junior|entry.level|intern(ship)?|trainee|training|no experience)\b/i.test(
      job.title + ' ' + job.description,
    )
  )
    reasons.push('Required experience is unclear.')
  const email = extractApplyEmail(job.description)
  if (!email) reasons.push('Use the original posting to confirm how to apply.')
  return {
    reason:
      reasons.join(' ') ||
      `${role || related || 'Saved role'} matches your role, location and experience preferences.`,
    needsReview: reasons.length > 0,
    applyEmail: email,
    applyMethod: classifyApplyMethod({
      applyEmail: email,
      url: job.url,
      description: job.description,
    }),
  }
}

async function persistMatches(profile: Profile | null, listings: JobSource[]) {
  const matches = []
  for (const job of listings) {
    const fit = assess(job, profile)
    if (!fit) continue
    const fingerprint = jobFingerprint(job.title, job.company)
    const data = {
      externalId: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      description: job.description,
      url: job.url,
      source: job.source,
      remote: job.remote,
      expiresAt: job.expiresAt ? new Date(job.expiresAt) : null,
    }
    const saved = await prisma.job.upsert({
      where: { fingerprint },
      create: { fingerprint, ...data },
      update: data,
    })
    matches.push({ ...job, ...fit, id: saved.id, match: scoreJobForProfile(job, profile || {}) })
  }
  return matches.sort((a, b) => b.match - a.match)
}

export async function discoverWithMeta(profile: Profile | null, clerkId?: string) {
  const fixture = sandboxListing(clerkId)
  const listings = fixture ? [fixture] : await fetchAllJobs(process.env.TECHMAP_RAPIDAPI_KEY)
  const matches = await persistMatches(profile, listings)
  return {
    matches,
    fetchedTotal: listings.length,
    sources: countJobsBySource(listings),
  }
}

export async function discover(profile: Profile | null, clerkId?: string) {
  return (await discoverWithMeta(profile, clerkId)).matches
}

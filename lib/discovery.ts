import { employerConflict } from './nigeria-jobs'
import { sandboxListing } from './sandbox-listing'
import type { Profile } from '@prisma/client'
import { prisma } from './prisma'
import { DEFAULT_ROLES } from './preferences'
import { countJobsBySource, fetchAllJobs, type JobSource } from './jobs'
import { jobFingerprint } from './job-fingerprint'
import { extractApplyEmail } from './extract-apply-email'
import { scoreJobForProfile } from './match'
import { classifyApplyMethod } from './apply-method'

type Listing = Pick<
  JobSource,
  'title' | 'company' | 'location' | 'description' | 'remote' | 'url'
> & { source?: string }
const SKIP_ROLE_WORDS = new Set(['junior', 'entry', 'level', 'computing', 'and', 'the', 'a', 'or'])
const PROGRAM_TITLE =
  /\b(intern(ship)?s?|graduate trainee|management trainee|trainee program(?:me)?|graduate program(?:me)?|graduate scheme|industrial training|siwes|nysc|attachment|fresher|fresh graduate|early career|campus hire|young professional|entry level graduate)\b/i
const SEEKS_PROGRAMS =
  /^(intern(ship)?s?|graduate trainee|trainee program(me)?|graduate program(me)?|management trainee|fresher|nysc|attachment)$/i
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
  for (const r of [...roles].sort((a, b) => roleCoreTerms(b).length - roleCoreTerms(a).length)) {
    const core = roleCoreTerms(r)
    if (!core.length) continue
    const inTitle = core.filter((w) => title.includes(w)).length
    if (inTitle === core.length) return r
  }
  return null
}

function relatedRoleMatch(roles: string[], job: Listing): string | null {
  if (
    roles.some((r) => /\b(it support|help ?desk)\b/i.test(r)) &&
    /\b(ict|it officer|it technician|desktop support|technical support|service desk|systems admin)\b/i.test(
      job.title,
    ) &&
    /\b(support|troubleshoot\w*|help ?desk|service desk)\b/i.test(job.description)
  ) {
    return 'Related IT support'
  }
  if (roles.some((r) => SEEKS_PROGRAMS.test(r.trim())) && PROGRAM_TITLE.test(job.title)) {
    return 'Internship or graduate trainee programme'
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
    location.includes(country.toLowerCase()) ||
    /^(worldwide|anywhere|global|worldwide remote)$/i.test(location)
  const locationFits = job.remote
    ? (profile?.remoteOnly ||
        locations.includes('remote') ||
        locations.includes(country.toLowerCase())) &&
      remoteLocationOpen
    : locations.some((l) => l !== 'remote' && location.includes(l))
  const reasons: string[] = []
  if (job.description.startsWith(employerConflict)) reasons.push(employerConflict)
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
  const earlyCareerListing = PROGRAM_TITLE.test(job.title)
  const overExperience = years.some((y) => y > (profile?.experienceYears || 0))
  const senior = /\b(senior|sr|lead|manager|principal|director|staff engineer|head of)\b/i.test(
    job.title,
  )
  if (overExperience || senior) reasons.push('Experience requirement needs review.')
  if (
    !years.length &&
    !earlyCareerListing &&
    !/\b(junior|entry.level|intern(ship)?|trainee|training|no experience)\b/i.test(
      job.title + ' ' + job.description,
    )
  )
    reasons.push('Required experience is unclear.')
  const eligibilityClear = !reasons.length
  const broad = role && /^(intern(ship)?s?|graduate trainee)$/i.test(role)
  const priority = (locationFits ? 4 : 0) + (eligibilityClear ? 2 : 0) + (role && !broad ? 1 : 0)
  const uncertainRemote =
    job.remote && /^(remote|unspecified|unknown|africa|emea|)$/i.test(location)
  const uncertainNigeria =
    job.source === 'myjobmag' &&
    country.toLowerCase() === 'nigeria' &&
    locations.includes('nigeria') &&
    /^(all|unspecified|unknown|nationwide)$/i.test(location)
  const explicitIntern =
    /\b(intern|internship)\b/i.test(job.title) &&
    !/\b(senior|principal|director|lead)\b/i.test(job.title)
  const dailyCandidate =
    (!senior || explicitIntern) &&
    !overExperience &&
    (locationFits ||
      uncertainNigeria ||
      (uncertainRemote && (profile?.remoteOnly || locations.includes('remote')))) &&
    !/\b(?:US|UK|EU|USA)[- ]only\b/i.test(job.description) &&
    !/\b(excluding|except|outside)\b/i.test(location)
  const email = extractApplyEmail(job.description)
  if (!email) reasons.push('Use the original posting to confirm how to apply.')
  return {
    priority,
    dailyCandidate,
    reason:
      (reasons.length && [role, ...reasons].filter(Boolean).join(' · ')) ||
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

async function persistMatches(
  profile: Profile | null,
  listings: JobSource[],
  daily?: { seen: Set<string>; limit: number },
) {
  const matches = []
  const ranked = listings
    .flatMap((job) => {
      const fit = assess(job, profile)
      if (!fit) return []
      const fingerprint = jobFingerprint(job.title, job.company)
      if (daily && (!fit.dailyCandidate || daily.seen.has(fingerprint))) return []
      return [{ job, fit, fingerprint, match: scoreJobForProfile(job, profile || {}) }]
    })
    .sort((a, b) => b.fit.priority - a.fit.priority || b.match - a.match)
  for (const { job, fit, fingerprint, match } of ranked.slice(0, daily?.limit)) {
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
    matches.push({ ...job, ...fit, id: saved.id, match })
  }
  return matches
}

export async function discoverWithMeta(
  profile: Profile | null,
  clerkId?: string,
  daily?: { seen: Set<string>; limit: number },
) {
  const fixture = sandboxListing(clerkId)
  const listings = fixture ? [fixture] : await fetchAllJobs(process.env.TECHMAP_RAPIDAPI_KEY)
  const matches = await persistMatches(profile, listings, daily)
  return {
    matches,
    fetchedTotal: listings.length,
    sources: countJobsBySource(listings),
  }
}

export async function discover(
  profile: Profile | null,
  clerkId?: string,
  daily?: { seen: Set<string>; limit: number },
) {
  return (await discoverWithMeta(profile, clerkId, daily)).matches
}

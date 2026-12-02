import Link from 'next/link'
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { BrandMark } from '@/components/brand-mark'

const nav = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#sources', label: 'Sources' },
]

const principles = [
  {
    title: 'Review before send',
    body: 'Drafts stay editable. Email apply only when you are ready—we do not blast employers silently.',
  },
  {
    title: 'Honest letters',
    body: 'AI must quote your CV. Gaps and missing requirements surface in the draft, not in the interview.',
  },
  {
    title: 'One logbook',
    body: 'Portal and email applications share the same timeline, statuses, and cover letter history.',
  },
  {
    title: 'Built for early career',
    body: 'Internships, graduate programmes, and support roles across Nigeria and remote-friendly markets.',
  },
]

const setupSteps = [
  {
    step: '01',
    title: 'Upload your CV',
    body: 'We extract text and skills into a private version you can download when applying.',
  },
  {
    step: '02',
    title: 'Set roles & locations',
    body: 'Target titles, country, and remote preferences drive matching—not a generic job blast.',
  },
  {
    step: '03',
    title: 'Prepare & apply',
    body: 'Open a match, generate a letter, finish on the employer site, and mark it submitted.',
  },
]

const sources = [
  'MyJobMag',
  'Remotive',
  'Greenhouse',
  'Lever',
  'RemoteOK',
  'Arbeitnow',
  'Jobicy',
]

export default async function HomePage() {
  const { userId } = await auth()
  if (userId) redirect('/dashboard')

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="sticky top-0 z-50 border-b border-stone-200/80 bg-stone-50/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
          <BrandMark onDark={false} />
          <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 sm:pt-16 lg:grid lg:grid-cols-2 lg:items-center lg:gap-14 lg:pb-24 lg:pt-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              CV-aware job workspace
            </p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl">
              Match openings.
              <span className="block text-teal-700">Draft with proof. Track what you sent.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">
              JobFlow is for candidates who want structure—not another job board. Discover roles,
              generate grounded cover letters, and keep portal applications organized while email
              sending is optional.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/sign-up"
                className="inline-flex rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Create free account
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                See how it works
              </a>
            </div>
            <ul className="mt-10 grid gap-3 sm:grid-cols-2 text-sm text-slate-600">
              {[
                'Portal apply live in beta',
                'No credit card',
                'Clerk-secured sign-in',
                'Email automation when you add a domain',
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <span className="text-teal-700" aria-hidden>
                    ✓
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-14 lg:mt-0">
            <DashboardPreview />
          </div>
        </section>

        <section
          id="how-it-works"
          className="scroll-mt-20 border-y border-slate-100 bg-slate-50 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Set up once, reuse daily</h2>
            <p className="mt-3 max-w-2xl text-slate-600">
              Three steps—no autopilot promises. You stay in the loop for every employer interaction.
            </p>
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {setupSteps.map((s) => (
                <article key={s.step} className="rounded-xl border border-slate-200 bg-white p-6">
                  <p className="font-mono text-sm font-medium text-teal-700">{s.step}</p>
                  <h3 className="mt-3 font-semibold text-slate-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">What you get inside</h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2">
              {principles.map((p) => (
                <article
                  key={p.title}
                  className="rounded-xl border border-slate-200 p-6 transition-shadow hover:shadow-lg hover:shadow-slate-200/40"
                >
                  <h3 className="font-semibold text-slate-900">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="sources" className="scroll-mt-20 border-t border-slate-100 bg-slate-50 py-14">
          <div className="mx-auto max-w-6xl px-6 text-center">
            <h2 className="text-lg font-semibold text-slate-900">Listings ingested from public feeds</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
              We aggregate and deduplicate—you filter and choose what is worth a draft.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              {sources.map((name) => (
                <span
                  key={name}
                  className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-medium text-slate-700"
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
          <div className="rounded-2xl border border-teal-200 bg-teal-50 px-8 py-12 text-center sm:px-12">
            <h2 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
              Open your workspace
            </h2>
            <p className="mx-auto mt-3 max-w-md text-slate-600">
              Join the beta, upload a CV, and prepare your first application in one sitting.
            </p>
            <Link
              href="/sign-up"
              className="mt-8 inline-flex rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Get started
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <BrandMark onDark={false} size="sm" />
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} JobFlow</p>
        </div>
      </footer>
    </div>
  )
}

function DashboardPreview() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-300/30">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <PipelineHeader />
      </div>
      <div className="space-y-3 p-5">
        <PipelineRow
          title="Graduate Trainee (Engineering)"
          meta="Yassir · Portal apply"
          status="Draft ready"
          statusTone="teal"
          score="78%"
        />
        <PipelineRow
          title="Junior IT Support"
          meta="Moniepoint · Lagos"
          status="Matched"
          statusTone="slate"
          score="82%"
        />
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">Cover letter excerpt</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            “…I supported Windows and printer issues in a school lab, which aligns with the
            first-line duties described in your posting. I would welcome the chance to contribute…”
          </p>
        </div>
      </div>
      <p className="border-t border-slate-100 px-5 py-3 text-center text-xs text-slate-400">
        Sample UI · your data after sign-in
      </p>
    </div>
  )
}

function PipelineHeader() {
  return (
    <>
      <div>
        <p className="text-sm font-semibold text-slate-900">Application pipeline</p>
        <p className="text-xs text-slate-500">This week · drafts & marked submits</p>
      </div>
      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
        Beta
      </span>
    </>
  )
}

function PipelineRow({
  title,
  meta,
  status,
  statusTone,
  score,
}: {
  title: string
  meta: string
  status: string
  statusTone: 'teal' | 'slate'
  score: string
}) {
  const statusClass =
    statusTone === 'teal' ? 'bg-teal-50 text-teal-800' : 'bg-stone-100 text-stone-700'
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 p-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500">{meta}</p>
        <span className={`mt-2 inline-block rounded-md px-2 py-0.5 text-xs font-medium ${statusClass}`}>
          {status}
        </span>
      </div>
      <span className="shrink-0 text-xs font-semibold text-teal-700">{score}</span>
    </div>
  )
}
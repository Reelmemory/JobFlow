import Link from 'next/link'

const palettes = [
  {
    id: 'current',
    name: 'Current · white + blue',
    note: 'Closest to typical blue SaaS',
    bg: '#ffffff',
    surface: '#f8fafc',
    border: '#e2e8f0',
    text: '#0f172a',
    muted: '#64748b',
    accent: '#1d4ed8',
    accentLabel: '#1d4ed8',
    cta: '#1d4ed8',
    nav: '#ffffff',
    swatches: ['#ffffff', '#1d4ed8', '#0f172a'],
  },
  {
    id: 'sage',
    name: 'Ink + sage',
    note: 'Calm · trustworthy',
    bg: '#fafaf9',
    surface: '#ffffff',
    border: '#d6d3d1',
    text: '#1c1917',
    muted: '#78716c',
    accent: '#0f766e',
    accentLabel: '#0f766e',
    cta: '#0f766e',
    nav: '#fafaf9',
    swatches: ['#fafaf9', '#0f766e', '#d1fae5'],
  },
  {
    id: 'amber',
    name: 'Charcoal + amber',
    note: 'Warm · distinct CTA',
    bg: '#ffffff',
    surface: '#fffbeb',
    border: '#fde68a',
    text: '#0f172a',
    muted: '#64748b',
    accent: '#1e293b',
    accentLabel: '#b45309',
    cta: '#d97706',
    nav: '#1e293b',
    navText: '#f8fafc' as string | undefined,
    swatches: ['#ffffff', '#1e293b', '#d97706'],
  },
  {
    id: 'coral',
    name: 'Midnight + coral',
    note: 'Modern · bold',
    bg: '#ffffff',
    surface: '#0c1222',
    border: '#e2e8f0',
    text: '#0f172a',
    muted: '#64748b',
    accent: '#0c1222',
    accentLabel: '#e11d48',
    cta: '#e11d48',
    nav: '#ffffff',
    swatches: ['#f8fafc', '#0c1222', '#e11d48'],
  },
  {
    id: 'forest',
    name: 'Forest + cream',
    note: 'Growth · early career',
    bg: '#fffbeb',
    surface: '#ffffff',
    border: '#bbf7d0',
    text: '#1c1917',
    muted: '#166534',
    accent: '#166534',
    accentLabel: '#166534',
    cta: '#166534',
    nav: '#fffbeb',
    swatches: ['#fffbeb', '#166534', '#1e293b'],
  },
]

export default function PalettePreviewPage() {
  return (
    <div className="min-h-screen bg-slate-100 py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">JobFlow color samples</h1>
            <p className="mt-1 text-sm text-slate-600">
              Same hero layout · pick one to apply across landing, auth, and dashboard.
            </p>
          </div>
          <Link href="/" className="text-sm font-medium text-teal-700 underline">
            Back to home
          </Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {palettes.map((p) => (
            <article
              key={p.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <PaletteNav p={p} />
              <div style={{ background: p.bg }} className="px-4 pb-4 pt-3">
                <p
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: p.accentLabel }}
                >
                  CV-aware workspace
                </p>
                <p className="mt-2 text-[15px] font-semibold leading-snug" style={{ color: p.text }}>
                  Match openings.
                  <span className="block" style={{ color: p.accent }}>
                    Draft with proof.
                  </span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ background: p.cta }}
                  >
                    Get started
                  </span>
                  <span
                    className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                    style={{ borderColor: p.border, color: p.text, background: p.surface }}
                  >
                    How it works
                  </span>
                </div>
                <PaletteSwatches p={p} />
              </div>
              <div className="border-t border-slate-100 px-4 py-3">
                <p className="text-sm font-medium text-slate-900">{p.name}</p>
                <p className="text-xs text-slate-500">{p.note}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

type Palette = (typeof palettes)[number] & { navText?: string }

function PaletteNav({ p }: { p: Palette }) {
  const navText = p.navText ?? p.text
  return (
    <div
      className="flex items-center justify-between border-b px-4 py-3"
      style={{ background: p.nav, borderColor: p.border, color: navText }}
    >
      <span className="text-sm font-semibold">JobFlow</span>
      <span className="text-[11px] opacity-70">Preview</span>
    </div>
  )
}

function PaletteSwatches({ p }: { p: Palette }) {
  return (
    <div
      className="mt-3 rounded-lg border p-2.5"
      style={{ background: p.surface, borderColor: p.border }}
    >
      <p className="text-[10px]" style={{ color: p.muted }}>
        Swatches
      </p>
      <div className="mt-1.5 flex gap-1.5">
        {p.swatches.map((hex) => (
          <span
            key={hex}
            className="h-5 w-8 rounded border border-black/10"
            style={{ background: hex }}
            title={hex}
          />
        ))}
      </div>
    </div>
  )
}
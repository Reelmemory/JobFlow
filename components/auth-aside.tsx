const items = [
  {
    title: 'Refresh real listings',
    body: 'Nigeria feeds, remote boards, and employer pages—scored to the roles you save.',
  },
  {
    title: 'Draft with evidence',
    body: 'Cover letters cite lines from your CV. You read every draft before anything goes out.',
  },
  {
    title: 'Track portal applies',
    body: 'Copy, open the employer site, attach your CV, and mark submitted in one log.',
  },
]

export function AuthAside({ mode }: { mode: 'signin' | 'signup' }) {
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-stone-900 via-stone-900 to-teal-900 p-10 text-white lg:flex">
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl"
        aria-hidden
      />
      <div className="relative">
        <p className="text-sm font-medium text-teal-200">
          {mode === 'signin' ? 'Welcome back' : 'Join JobFlow'}
        </p>
        <h2 className="mt-2 max-w-sm text-3xl font-semibold tracking-tight">
          {mode === 'signin' ? 'Your pipeline picks up where you left off.' : 'A calmer way to apply at scale.'}
        </h2>
      </div>
      <ol className="relative mt-12 space-y-8 border-l border-white/15 pl-6">
        {items.map((item, i) => (
          <li key={item.title}>
            <span className="absolute -left-[1.3rem] flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-xs font-semibold">
              {i + 1}
            </span>
            <h3 className="text-sm font-semibold">{item.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">{item.body}</p>
          </li>
        ))}
      </ol>
      <ul className="relative mt-10 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400">
        <li>✓ You control portal submits</li>
        <li>✓ Optional email when ready</li>
        <li>✓ Pause preferences any time</li>
      </ul>
    </aside>
  )
}
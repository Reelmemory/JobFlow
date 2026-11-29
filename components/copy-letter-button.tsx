'use client'

import { useState } from 'react'

export function CopyLetterButton({ text }: { text: string }) {
  const [done, setDone] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setDone(true)
      window.setTimeout(() => setDone(false), 2000)
    } catch {
      setDone(false)
    }
  }

  if (!text.trim()) return null

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-50"
    >
      {done ? 'Copied' : 'Copy cover letter'}
    </button>
  )
}
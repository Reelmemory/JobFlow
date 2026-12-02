import type { ReactNode } from 'react'
import Link from 'next/link'
import { BrandMark } from '@/components/brand-mark'
import { AuthAside } from '@/components/auth-aside'

export function AuthFrame({
  mode,
  children,
}: {
  mode: 'signin' | 'signup'
  children: ReactNode
}) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 lg:grid lg:grid-cols-2">
      <div className="flex min-h-screen flex-col justify-center px-6 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between gap-4">
            <BrandMark href="/" size="sm" onDark={false} />
            <Link href="/" className="text-sm font-medium text-stone-500 hover:text-teal-800">
              Home
            </Link>
          </div>
          <h1 className="mb-1 text-2xl font-semibold tracking-tight">
            {mode === 'signin' ? 'Sign in' : 'Create your account'}
          </h1>
          <p className="mb-8 text-sm text-stone-500">
            {mode === 'signin'
              ? 'Access your matches, drafts, and application history.'
              : 'Free while we are in beta. Set up in a few minutes.'}
          </p>
          <div className={`auth-${mode}`}>{children}</div>
        </div>
      </div>
      <AuthAside mode={mode} />
    </div>
  )
}
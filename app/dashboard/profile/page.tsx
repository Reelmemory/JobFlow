import { HuntSettings } from './hunt-settings'
import { auth } from '@clerk/nextjs/server'
import { loadProfileForm } from '@/lib/profile-ops'
import { ProfileForm } from './profile-form'
import { PortalModeNotice } from '@/components/portal-mode-notice'

export const dynamic = 'force-dynamic'

export default async function ProfilePage() {
  const { userId } = await auth()
  if (!userId) return null

  const initial = await loadProfileForm(userId)
  return (
    <>
      <PortalModeNotice className="mb-6 max-w-2xl" />
      <ProfileForm initial={initial} />
      <HuntSettings clerkId={userId} />
    </>
  )
}

export const maxDuration = 300

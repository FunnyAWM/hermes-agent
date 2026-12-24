import { useEffect } from 'react'

import { $onboardingChatOpener, type OnboardingRequest, type OnboardingResume } from '@/store/onboarding-run'
import { markOnboardingDecided } from '@/store/onboarding-presence'
import { isMainWindow } from '@/store/windows'

// First-run onboarding no longer opens on its own: this fork boots straight into the main chat, so the
// due check is marked decided as soon as the gateway is open (the boot overlay holds until then).
// Settings' Run onboarding again still opens its chat through the same opener.
export function useFirstRunOnboarding(_request: OnboardingRequest, open: OnboardingResume, gatewayOpen: boolean): void {
  useEffect(() => {
    if (!isMainWindow() || gatewayOpen) {
      markOnboardingDecided()
    }
  }, [gatewayOpen])

  useEffect(() => {
    if (!isMainWindow()) {
      return
    }

    $onboardingChatOpener.set(open)

    return () => $onboardingChatOpener.set(null)
  }, [open])
}

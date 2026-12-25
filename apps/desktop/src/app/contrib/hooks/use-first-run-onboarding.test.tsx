// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { OnboardingRequest, OnboardingResume } from '@/store/onboarding-run'
import type * as WindowsStore from '@/store/windows'

let mainWindow = true

vi.mock('@/store/windows', async importOriginal => ({ ...(await importOriginal<typeof WindowsStore>()), isMainWindow: () => mainWindow }))

const { $onboardingDecided } = await import('@/store/onboarding-presence')
const { $onboardingChatOpener } = await import('@/store/onboarding-run')
const { useFirstRunOnboarding } = await import('./use-first-run-onboarding')

const open = (() => undefined) as unknown as OnboardingResume

describe('useFirstRunOnboarding', () => {
  beforeEach(() => {
    mainWindow = true
    $onboardingDecided.set(false)
    $onboardingChatOpener.set(null)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('boots straight into the main chat: holds the decision until the gateway opens', () => {
    const request = vi.fn()
    const { rerender } = renderHook(
      ({ gatewayOpen }) => useFirstRunOnboarding(request as unknown as OnboardingRequest, open, gatewayOpen),
      { initialProps: { gatewayOpen: false } }
    )

    expect($onboardingDecided.get()).toBe(false)
    expect(request).not.toHaveBeenCalled()

    rerender({ gatewayOpen: true })

    expect($onboardingDecided.get()).toBe(true)
    expect(request).not.toHaveBeenCalled()
  })

  it('keeps the manual opener registered while the main window is mounted', () => {
    const { unmount } = renderHook(() => useFirstRunOnboarding({} as OnboardingRequest, open, false))

    expect($onboardingChatOpener.get()).toBe(open)

    unmount()

    expect($onboardingChatOpener.get()).toBeNull()
  })

  it('marks a secondary window decided at once and registers no opener', () => {
    mainWindow = false

    renderHook(() => useFirstRunOnboarding({} as OnboardingRequest, open, false))

    expect($onboardingDecided.get()).toBe(true)
    expect($onboardingChatOpener.get()).toBeNull()
  })
})

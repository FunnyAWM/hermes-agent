import type * as HermesSdk from '@hermes/plugin-sdk'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BotsPage } from './bots-page'
import type * as CanonicalChatModule from './canonical-chat'
import type * as DataModule from './data'
import { $lastRoster } from './data'
import { translateBotsIn } from './i18n-test-helper'
import type { RosterRow } from './types'

const { ensureBotMetadata, openRosterBot, refetch, useRoster } = vi.hoisted(() => ({
  ensureBotMetadata: vi.fn(),
  openRosterBot: vi.fn(),
  refetch: vi.fn(),
  useRoster: vi.fn()
}))

vi.mock('@hermes/plugin-sdk', async importOriginal => {
  const sdk = await importOriginal<typeof HermesSdk>()

  return { ...sdk, usePluginI18n: () => translateBotsIn('en') }
})

vi.mock('./data', async importOriginal => ({
  ...(await importOriginal<typeof DataModule>()),
  useRoster
}))

vi.mock('./canonical-chat', async importOriginal => ({
  ...(await importOriginal<typeof CanonicalChatModule>()),
  ensureBotMetadata
}))

vi.mock('./roster-actions', () => ({ openRosterBot }))

vi.mock('./bot-row', () => ({
  BotRow: ({ bot, onEdit }: { bot: RosterRow; onEdit: (bot: RosterRow) => void }) => (
    <button onClick={() => onEdit(bot)} type="button">
      {bot.name}
    </button>
  )
}))

vi.mock('./edit-profile-dialog', () => ({
  EditProfileDialog: ({ bot, open }: { bot: null | RosterRow; open: boolean }) =>
    open && bot ? <div role="dialog">{`edit ${bot.name}`}</div> : null
}))


const defaultBot: RosterRow = { name: 'default', connectionId: 'local' }
const otherBot: RosterRow = { name: 'research', connectionId: 'local' }

beforeEach(() => {
  vi.clearAllMocks()
  ensureBotMetadata.mockResolvedValue({})
  openRosterBot.mockResolvedValue(true)
  useRoster.mockReturnValue({ data: undefined, error: null, refetch })
  $lastRoster.set([defaultBot, otherBot])
})

afterEach(() => {
  cleanup()
  $lastRoster.set([])
})

describe('BotsPage', () => {
  it('lists only the default bot and opens its main chat', () => {
    render(<BotsPage />)

    expect(screen.queryByRole('button', { name: 'research' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open bot chat' }))
    expect(openRosterBot).toHaveBeenCalledWith(defaultBot)
  })

  it('opens Edit Profile for the default bot', async () => {
    render(<BotsPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Edit…' }))

    expect((await screen.findByRole('dialog')).textContent).toBe('edit default')
  })
})
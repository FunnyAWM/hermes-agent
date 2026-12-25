/**
 * Portal Bots page (`/bots`): the redesign's entry to the fork's single-assistant
 * Bots section (PRD §5.5). The classic shell keeps the Bots sidebar pane; the
 * redesign hosts Bots inside the Agents page, so this page restores the single
 * default bot, its main chat and Edit Profile using the portal's page elements.
 */

import './bots-page.css'

import { Button, Codicon, ErrorState, PageCard, PageHeader, useI18n, useValue } from '@hermes/plugin-sdk'
import { useState } from 'react'

import { BotRow } from './bot-row'
import { ensureBotMetadata } from './canonical-chat'
import { $botMeta, $lastRoster, useRoster } from './data'
import { EditProfileDialog } from './edit-profile-dialog'
import { useBots } from './i18n'
import { openRosterBot } from './roster-actions'
import { sortRosterBots } from './roster-pane-derivation'
import { singleBotRoster } from './single-bot'
import type { RosterRow } from './types'

export function BotsPage() {
  const { t } = useI18n()
  const b = useBots()
  const { data, error, refetch } = useRoster()
  const allMeta = useValue($botMeta)
  const lastRoster = useValue($lastRoster)
  const [editing, setEditing] = useState<null | RosterRow>(null)

  const live = Array.isArray(data?.profiles) ? data.profiles : null
  const source = live ?? lastRoster
  const bot = singleBotRoster(sortRosterBots(source, allMeta).roster)[0] ?? null

  const edit = (target: RosterRow) =>
    void ensureBotMetadata(target)
      .then(() => setEditing(target))
      .catch(() => setEditing(target))

  return (
    <div className="bots-page" data-page-surface="">
      <div className="bots-page-stage page-stage" data-scrolls="">
        <PageHeader
          actions={
            bot ? (
              <>
                <Button onClick={() => void openRosterBot(bot)} size="sm">
                  <Codicon name="comment-discussion" />
                  {b.bot.openBotChat}
                </Button>
                <Button onClick={() => edit(bot)} size="sm" variant="secondary">
                  <Codicon name="edit" />
                  {b.bot.editMenu}
                </Button>
              </>
            ) : undefined
          }
          title={b.roster.title}
        />
        <div className="bots-page-body">
          {bot ? (
            <PageCard className="bots-page-bot">
              <BotRow
                bot={bot}
                onDelete={() => undefined}
                onEdit={edit}
                onGroup={() => undefined}
                onNewSection={() => undefined}
                singleBot
              />
            </PageCard>
          ) : error && !source.length ? (
            <ErrorState
              description={b.roster.rosterUnavailable(error instanceof Error ? error.message : String(error))}
              title={t.common.error}
            >
              <Button onClick={() => void refetch()} variant="secondary">
                {b.roster.retryNow}
              </Button>
            </ErrorState>
          ) : (
            <p className="bots-page-note">{t.common.loading}</p>
          )}
        </div>
      </div>
      <EditProfileDialog bot={editing} onClose={() => setEditing(null)} open={editing !== null} />
    </div>
  )
}

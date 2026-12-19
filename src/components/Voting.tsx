import { useState } from 'react'
import type { Player } from '../game/types'
import { sfx } from '../audio/sfx'
import { ChatLog } from './Clues'
import { Avatar, Modal, Plate } from './ui'
import { isHost, isOnline, nameOf, type Ctrl } from './ctrl'
import { L } from '../i18n'

function VoteGrid({ players, onPick }: { players: Player[]; onPick: (id: string) => void }) {
  return (
    <div className="pick-grid">
      {players.map((p) => (
        <button key={p.id} className="pick-card" onClick={() => onPick(p.id)}>
          <Avatar color={p.color} size={28} />
          <span>{p.name}</span>
        </button>
      ))}
    </div>
  )
}

export function VotePanel({
  c,
  onGuess,
  onAccuse,
  voterId,
  setVoterId,
  pending,
  setPending,
}: {
  c: Ctrl
  onGuess: () => void
  onAccuse: (id: string) => void
  /** jedno urządzenie: kto właśnie głosuje (po przekazaniu urządzenia) */
  voterId: string | null
  setVoterId: (id: string | null) => void
  /** wskazany podejrzany, czeka na zatwierdzenie */
  pending: string | null
  setPending: (id: string | null) => void
}) {
  const { s, act, net } = c
  const [voter, setVoter] = useState<Player | null>(null)
  const host = isHost(c)
  const nextVoter = s.players.find((p) => !s.votes[p.id])
  const voted = Object.keys(s.votes).length
  const myVote = net ? s.votes[net.me] : undefined

  const secretList = (
    <>
      <div className="progress">
        <div style={{ width: `${(voted / s.players.length) * 100}%` }} />
      </div>
      <ul className="votelist">
        {s.players.map((p) => (
          <li key={p.id} className={`${s.votes[p.id] ? 'ok' : ''}${isOnline(c, p.id) ? '' : ' offline'}`}>
            <Avatar color={p.color} size={16} /> {p.name} <span>{s.votes[p.id] ? L('✓ zagłosował(a)', '✓ voted') : '…'}</span>
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <div className="side-stack clue-stack">
      <Plate tone="blood">
        <h2 className="h2">{L('Głosowanie', 'Voting')}</h2>
        {s.settings.voteMode === 'secret' && !net && (
          <>
            {voterId ? (
              <>
                <p className="small">
                  {L('Głosuje', 'Voting:')} <b>{nameOf(c, voterId)}</b>
                  {L(': wskaż impostora przy ognisku albo wybierz z listy.', ' — point at the impostor by the fire or pick from the list.')}
                </p>
                <VoteGrid players={s.players.filter((p) => p.id !== voterId)} onPick={setPending} />
                <button className="btn ghost small" onClick={() => setVoterId(null)}>
                  {L('Wróć', 'Back')}
                </button>
              </>
            ) : (
              <>
                <p className="small">{L('Każdy głosuje w tajemnicy. Podawajcie sobie urządzenie.', 'Everyone votes in secret. Pass the device around.')}</p>
                {secretList}
                {nextVoter && (
                  <button className="btn big wide" onClick={() => setVoter(nextVoter)}>
                    {L('Głosuje', 'Voting')}: {nextVoter.name} ▶
                  </button>
                )}
              </>
            )}
          </>
        )}
        {s.settings.voteMode === 'secret' && net && (
          <>
            {!myVote ? (
              <>
                <p className="small">
                  {L(
                    'Kto jest impostorem? Wskaż postać przy ognisku albo wybierz z listy. Twój głos jest tajny.',
                    'Who is the impostor? Point at a figure by the fire or pick from the list. Your vote is secret.',
                  )}
                </p>
                <VoteGrid players={s.players.filter((p) => p.id !== net.me)} onPick={setPending} />
              </>
            ) : (
              <p className="small">
                {L('Twój głos', 'Your vote')}: <b>{nameOf(c, myVote)}</b>. {L('Czekamy na resztę…', 'Waiting for the others…')}
              </p>
            )}
            {secretList}
            {host && voted > 0 && voted < s.players.length && (
              <button className="btn ghost small" onClick={() => act({ type: 'forceVotes' })}>
                {L('Zakończ głosowanie teraz', 'End voting now')} ({voted}/{s.players.length})
              </button>
            )}
          </>
        )}
        {s.settings.voteMode === 'open' &&
          (host ? (
            <>
              <p className="small">
                {net
                  ? L('Po dyskusji wskaż podejrzanego w imieniu wszystkich', 'After the discussion, point at the suspect for everyone')
                  : L('Wspólnie wybierzcie podejrzanego', 'Choose the suspect together')}
                {L(': kliknij postać przy ognisku albo imię poniżej.', ': click a figure by the fire or a name below.')}
              </p>
              <VoteGrid players={s.players} onPick={onAccuse} />
            </>
          ) : (
            <p className="small">
              {L(
                `Dyskutujcie! ${nameOf(c, net?.hostId)} wskaże, kogo wyrzucacie z ogniska.`,
                `Discuss! ${nameOf(c, net?.hostId)} will point at who gets banished from the fire.`,
              )}
            </p>
          ))}
        <p className="muted small">{L('Remis w głosowaniu = impostor ucieka w ciemność i wygrywa.', 'A tied vote = the impostor escapes into the dark and wins.')}</p>
      </Plate>

      <Plate className="log-plate">
        <h2 className="h2">{L('Podpowiedzi', 'Clues')}</h2>
        <ChatLog s={s} />
        <div className="row wrap log-actions">
          <button className="btn danger" onClick={onGuess}>
            {L('🗡 Zgaduję hasło', '🗡 I’ll guess the word')}
          </button>
        </div>
      </Plate>

      {pending && (
        <Modal onClose={() => setPending(null)}>
          <div className="reveal">
            <Avatar color={s.players.find((p) => p.id === pending)?.color ?? 0} size={64} />
            <h3 className="h2">
              {net
                ? L(`Głosujesz na: ${nameOf(c, pending)}?`, `Vote for ${nameOf(c, pending)}?`)
                : L(`${nameOf(c, voterId ?? '')} głosuje na: ${nameOf(c, pending)}?`, `${nameOf(c, voterId ?? '')} votes for ${nameOf(c, pending)}?`)}
            </h3>
            <div className="row center">
              <button className="btn ghost" onClick={() => setPending(null)}>
                {L('Zmień', 'Change')}
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  sfx.vote()
                  act({ type: 'vote', voterId: net?.me ?? voterId ?? '', targetId: pending })
                  setPending(null)
                  setVoterId(null)
                }}
              >
                {L('Oddaję głos', 'Cast vote')}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {voter && (
        <Modal onClose={() => setVoter(null)}>
          <div className="reveal">
            <Avatar color={voter.color} size={64} />
            <p>{L('Przekaż urządzenie', 'Pass the device to')}</p>
            <div className="reveal-name">{voter.name}</div>
            <button
              className="btn big"
              onClick={() => {
                setVoterId(voter.id)
                setVoter(null)
              }}
            >
              {L(`Jestem ${voter.name}, głosuję`, `I’m ${voter.name}, I’ll vote`)}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function AccuseModal({ c, targetId, onClose }: { c: Ctrl; targetId: string; onClose: () => void }) {
  const p = c.s.players.find((x) => x.id === targetId)
  if (!p) return null
  return (
    <Modal onClose={onClose}>
      <div className="reveal">
        <Avatar color={p.color} size={64} />
        <h3 className="h2">{L(`Oskarżyć: ${p.name}?`, `Accuse ${p.name}?`)}</h3>
        <p className="small muted">{L('Jeśli to niewinna osoba, impostor wygrywa.', 'If they are innocent, the impostor wins.')}</p>
        <div className="row center">
          <button className="btn ghost" onClick={onClose}>
            {L('Jeszcze nie', 'Not yet')}
          </button>
          <button
            className="btn danger"
            onClick={() => {
              sfx.vote()
              c.act({ type: 'openVote', targetId })
              onClose()
            }}
          >
            {L('Wygnać z ogniska!', 'Banish from the fire!')}
          </button>
        </div>
      </div>
    </Modal>
  )
}

export function LastChanceModal({ c }: { c: Ctrl }) {
  const { s, act, net } = c
  const [guess, setGuess] = useState('')
  const p = s.players.find((x) => x.id === s.eliminatedId)
  if (!p) return null
  const canGuess = !net || net.me === s.impostorId
  return (
    <Modal>
      <div className="reveal">
        <Avatar color={p.color} size={64} />
        <div className="reveal-name blood">
          {net?.me === p.id ? L('Złapali Cię!', 'You got caught!') : L(`${p.name} to impostor!`, `${p.name} is the impostor!`)}
        </div>
        {canGuess ? (
          <>
            <p>
              <b>{L('Ostatnia szansa.', 'Last chance.')}</b>{' '}
              {L('Impostor może jeszcze się uratować, zgadując hasło. Bez limitu czasu.', 'The impostor can still save themselves by guessing the word. No time limit.')}
            </p>
            <input
              className="input wide"
              autoFocus
              placeholder={L('Hasło…', 'Word…')}
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && guess.trim() && act({ type: 'lastChanceGuess', guess })}
            />
            <div className="row center">
              <button className="btn ghost" onClick={() => act({ type: 'lastChanceGuess', guess: '' })}>
                {L('Poddaję się', 'I give up')}
              </button>
              <button className="btn danger" disabled={!guess.trim()} onClick={() => act({ type: 'lastChanceGuess', guess })}>
                {L('Zgaduję!', 'Guess!')}
              </button>
            </div>
          </>
        ) : (
          <p>
            <b>{L('Ostatnia szansa.', 'Last chance.')}</b>{' '}
            {L(
              `${p.name} próbuje odgadnąć hasło… Trzymajcie kciuki, żeby spudłował(a).`,
              `${p.name} is trying to guess the word… Fingers crossed they miss.`,
            )}
          </p>
        )}
      </div>
    </Modal>
  )
}

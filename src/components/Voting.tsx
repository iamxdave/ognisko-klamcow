import { useState } from 'react'
import type { Player } from '../game/types'
import { sfx } from '../audio/sfx'
import { ChatLog } from './Clues'
import { Avatar, Modal, Plate } from './ui'
import { isHost, isOnline, nameOf, type Ctrl } from './ctrl'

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

export function VotePanel({ c, onGuess, onAccuse }: { c: Ctrl; onGuess: () => void; onAccuse: (id: string) => void }) {
  const { s, act, net } = c
  const [voter, setVoter] = useState<Player | null>(null)
  const [ready, setReady] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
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
            <Avatar color={p.color} size={16} /> {p.name} <span>{s.votes[p.id] ? '✓ zagłosował(a)' : '…'}</span>
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <div className="side-stack">
      <Plate tone="blood">
        <h2 className="h2">Głosowanie</h2>
        {s.settings.voteMode === 'secret' && !net && (
          <>
            <p className="small">Każdy głosuje w tajemnicy. Podawajcie sobie urządzenie.</p>
            {secretList}
            {nextVoter && (
              <button
                className="btn big wide"
                onClick={() => {
                  setVoter(nextVoter)
                  setReady(false)
                }}
              >
                Głosuje: {nextVoter.name} ▶
              </button>
            )}
          </>
        )}
        {s.settings.voteMode === 'secret' && net && (
          <>
            {!myVote ? (
              <>
                <p className="small">Kto jest impostorem? Twój głos jest tajny.</p>
                <VoteGrid players={s.players.filter((p) => p.id !== net.me)} onPick={setPending} />
              </>
            ) : (
              <p className="small">
                Twój głos: <b>{nameOf(c, myVote)}</b>. Czekamy na resztę…
              </p>
            )}
            {secretList}
            {host && voted > 0 && voted < s.players.length && (
              <button className="btn ghost small" onClick={() => act({ type: 'forceVotes' })}>
                Zakończ głosowanie teraz ({voted}/{s.players.length})
              </button>
            )}
          </>
        )}
        {s.settings.voteMode === 'open' &&
          (host ? (
            <>
              <p className="small">
                {net ? 'Po dyskusji wskaż podejrzanego w imieniu wszystkich' : 'Wspólnie wybierzcie podejrzanego'}: kliknij postać przy ognisku albo imię
                poniżej.
              </p>
              <VoteGrid players={s.players} onPick={onAccuse} />
            </>
          ) : (
            <p className="small">Dyskutujcie! {nameOf(c, net?.hostId)} wskaże, kogo wyrzucacie z ogniska.</p>
          ))}
        <p className="muted small">Remis w głosowaniu = impostor ucieka w ciemność i wygrywa.</p>
      </Plate>

      <Plate>
        <h2 className="h2">Podpowiedzi</h2>
        <ChatLog s={s} />
      </Plate>

      <div className="row wrap">
        <button className="btn danger" onClick={onGuess}>
          🗡 Zgaduję hasło
        </button>
      </div>

      {pending && (
        <Modal onClose={() => setPending(null)}>
          <div className="reveal">
            <Avatar color={s.players.find((p) => p.id === pending)?.color ?? 0} size={64} />
            <h3 className="h2">Głosujesz na: {nameOf(c, pending)}?</h3>
            <div className="row center">
              <button className="btn ghost" onClick={() => setPending(null)}>
                Zmień
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  sfx.vote()
                  act({ type: 'vote', voterId: net?.me ?? '', targetId: pending })
                  setPending(null)
                }}
              >
                Oddaję głos
              </button>
            </div>
          </div>
        </Modal>
      )}

      {voter && (
        <Modal onClose={() => setVoter(null)}>
          <div className="reveal">
            {!ready ? (
              <>
                <Avatar color={voter.color} size={64} />
                <p>Przekaż urządzenie</p>
                <div className="reveal-name">{voter.name}</div>
                <button className="btn big" onClick={() => setReady(true)}>
                  Jestem {voter.name}, głosuję
                </button>
              </>
            ) : (
              <>
                <h3 className="h2">Kto jest impostorem?</h3>
                <VoteGrid
                  players={s.players.filter((p) => p.id !== voter.id)}
                  onPick={(id) => {
                    sfx.vote()
                    act({ type: 'vote', voterId: voter.id, targetId: id })
                    setVoter(null)
                  }}
                />
              </>
            )}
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
        <h3 className="h2">Oskarżyć: {p.name}?</h3>
        <p className="small muted">Jeśli to niewinna osoba, impostor wygrywa.</p>
        <div className="row center">
          <button className="btn ghost" onClick={onClose}>
            Jeszcze nie
          </button>
          <button
            className="btn danger"
            onClick={() => {
              sfx.vote()
              c.act({ type: 'openVote', targetId })
              onClose()
            }}
          >
            Wygnać z ogniska!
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
        <div className="reveal-name blood">{net?.me === p.id ? 'Złapali Cię!' : `${p.name} to impostor!`}</div>
        {canGuess ? (
          <>
            <p>
              <b>Ostatnia szansa.</b> Impostor może jeszcze się uratować, zgadując hasło. Bez limitu czasu.
            </p>
            <input
              className="input wide"
              autoFocus
              placeholder="Hasło…"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && guess.trim() && act({ type: 'lastChanceGuess', guess })}
            />
            <div className="row center">
              <button className="btn ghost" onClick={() => act({ type: 'lastChanceGuess', guess: '' })}>
                Poddaję się
              </button>
              <button className="btn danger" disabled={!guess.trim()} onClick={() => act({ type: 'lastChanceGuess', guess })}>
                Zgaduję!
              </button>
            </div>
          </>
        ) : (
          <p>
            <b>Ostatnia szansa.</b> {p.name} próbuje odgadnąć hasło… Trzymajcie kciuki, żeby spudłował(a).
          </p>
        )}
      </div>
    </Modal>
  )
}

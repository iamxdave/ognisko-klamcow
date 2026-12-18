import { useState, type Dispatch } from 'react'
import type { Action, GameState, Player } from '../game/types'
import { sfx } from '../audio/sfx'
import { ChatLog } from './Clues'
import { Avatar, Modal, Plate } from './ui'

export function VotePanel({
  s,
  dispatch,
  onGuess,
  onAccuse,
}: {
  s: GameState
  dispatch: Dispatch<Action>
  onGuess: () => void
  onAccuse: (id: string) => void
}) {
  const [voter, setVoter] = useState<Player | null>(null)
  const [ready, setReady] = useState(false)
  const nextVoter = s.players.find((p) => !s.votes[p.id])
  const voted = Object.keys(s.votes).length

  return (
    <div className="side-stack">
      <Plate tone="blood">
        <h2 className="h2">Głosowanie</h2>
        {s.settings.voteMode === 'secret' ? (
          <>
            <p className="small">Każdy głosuje w tajemnicy. Podawajcie sobie urządzenie.</p>
            <div className="progress">
              <div style={{ width: `${(voted / s.players.length) * 100}%` }} />
            </div>
            <ul className="votelist">
              {s.players.map((p) => (
                <li key={p.id} className={s.votes[p.id] ? 'ok' : ''}>
                  <Avatar color={p.color} size={16} /> {p.name} <span>{s.votes[p.id] ? '✓ zagłosował(a)' : '…'}</span>
                </li>
              ))}
            </ul>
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
        ) : (
          <>
            <p className="small">Wspólnie wybierzcie podejrzanego: kliknijcie postać przy ognisku albo imię poniżej.</p>
            <div className="pick-grid">
              {s.players.map((p) => (
                <button key={p.id} className="pick-card" onClick={() => onAccuse(p.id)}>
                  <Avatar color={p.color} size={24} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </>
        )}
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
                <div className="pick-grid">
                  {s.players
                    .filter((p) => p.id !== voter.id)
                    .map((p) => (
                      <button
                        key={p.id}
                        className="pick-card"
                        onClick={() => {
                          sfx.vote()
                          dispatch({ type: 'vote', voterId: voter.id, targetId: p.id })
                          setVoter(null)
                        }}
                      >
                        <Avatar color={p.color} size={28} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

export function AccuseModal({ s, targetId, dispatch, onClose }: { s: GameState; targetId: string; dispatch: Dispatch<Action>; onClose: () => void }) {
  const p = s.players.find((x) => x.id === targetId)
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
              dispatch({ type: 'openVote', targetId })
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

export function LastChanceModal({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  const [guess, setGuess] = useState('')
  const p = s.players.find((x) => x.id === s.eliminatedId)
  if (!p) return null
  return (
    <Modal>
      <div className="reveal">
        <Avatar color={p.color} size={64} />
        <div className="reveal-name blood">{p.name} to impostor!</div>
        <p>
          <b>Ostatnia szansa.</b> Impostor może jeszcze uratować się, zgadując hasło. Bez limitu czasu.
        </p>
        <input
          className="input wide"
          autoFocus
          placeholder="Hasło…"
          value={guess}
          onChange={(e) => setGuess(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && guess.trim() && dispatch({ type: 'lastChanceGuess', guess })}
        />
        <div className="row center">
          <button className="btn ghost" onClick={() => dispatch({ type: 'lastChanceGuess', guess: '' })}>
            Poddaję się
          </button>
          <button className="btn danger" disabled={!guess.trim()} onClick={() => dispatch({ type: 'lastChanceGuess', guess })}>
            Zgaduję!
          </button>
        </div>
      </div>
    </Modal>
  )
}

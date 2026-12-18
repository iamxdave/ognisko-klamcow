import { useEffect, useRef, useState, type Dispatch } from 'react'
import type { Action, GameState } from '../game/types'
import { clueRevealsWord } from '../game/text'
import { sfx } from '../audio/sfx'
import { Avatar, Modal, Plate } from './ui'

export function ChatLog({ s }: { s: GameState }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' })
  }, [s.clues.length])
  const byId = new Map(s.players.map((p) => [p.id, p]))
  let lastRound = 0
  return (
    <div className="chat" ref={ref}>
      {s.clues.length === 0 && <p className="muted small center">Tu pojawią się podpowiedzi.</p>}
      {s.clues.map((c) => {
        const p = byId.get(c.playerId)
        const sep = c.round !== lastRound
        lastRound = c.round
        return (
          <div key={c.id}>
            {sep && <div className="chat-sep">— runda {c.round} —</div>}
            <div className="chat-line">
              {p && <Avatar color={p.color} size={16} />}
              <b>{p?.name ?? '?'}:</b>
              {c.text ? <span className="chat-text">„{c.text}”</span> : <i className="muted">powiedział(a) na głos</i>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function CluePanel({
  s,
  dispatch,
  onGuess,
  onRecall,
}: {
  s: GameState
  dispatch: Dispatch<Action>
  onGuess: () => void
  onRecall: () => void
}) {
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const current = s.players.find((p) => p.id === s.order[s.turn])

  useEffect(() => {
    setText('')
    setErr('')
    if (!s.cluesDone) inputRef.current?.focus()
  }, [s.turn, s.round, s.cluesDone])

  const send = (spoken: boolean) => {
    if (!spoken) {
      const t = text.trim()
      if (!t) return
      if (s.card && clueRevealsWord(t, s.card.word)) {
        sfx.error()
        setErr('Ta podpowiedź zdradza hasło! Wymyśl coś innego.')
        return
      }
      sfx.send()
      dispatch({ type: 'clue', text: t })
    } else {
      sfx.click()
      dispatch({ type: 'clue', text: null })
    }
  }

  return (
    <div className="side-stack">
      <Plate>
        <div className="hud-row">
          <span className="pill">
            Runda {Math.min(s.round, s.totalRounds)}/{s.totalRounds}
          </span>
          <span className="pill dim">{s.card?.category}</span>
        </div>
        {!s.cluesDone && current ? (
          <>
            <div className="now">
              <Avatar color={current.color} size={36} />
              <div>
                <div className="muted small">Teraz podpowiada</div>
                <div className="now-name">{current.name}</div>
              </div>
            </div>
            <div className="row">
              <input
                ref={inputRef}
                className="input grow"
                placeholder="Podpowiedź (jedno słowo lub krótko)…"
                value={text}
                maxLength={40}
                onChange={(e) => {
                  setText(e.target.value)
                  setErr('')
                }}
                onKeyDown={(e) => e.key === 'Enter' && send(false)}
              />
              <button className="btn" disabled={!text.trim()} onClick={() => send(false)}>
                Wyślij
              </button>
            </div>
            {err && <p className="err">{err}</p>}
            <button className="btn ghost wide" onClick={() => send(true)}>
              🗣 Powiedziane na głos — dalej
            </button>
          </>
        ) : (
          <div className="done">
            <p>
              <b>Wszyscy dali podpowiedzi.</b> Pogadajcie przy ognisku: kto kręci?
            </p>
            <div className="row wrap">
              <button className="btn" onClick={() => dispatch({ type: 'startVoting' })}>
                Głosowanie ▶
              </button>
              <button className="btn ghost" onClick={() => dispatch({ type: 'extraRound' })}>
                + jeszcze jedna runda
              </button>
            </div>
          </div>
        )}
      </Plate>

      <Plate>
        <h2 className="h2">Podpowiedzi</h2>
        <ChatLog s={s} />
      </Plate>

      <div className="row wrap">
        <button className="btn danger" onClick={onGuess}>
          🗡 Zgaduję hasło
        </button>
        <button className="btn ghost" onClick={onRecall}>
          👁 Moja karta
        </button>
        {!s.cluesDone && (
          <button className="btn ghost" onClick={() => dispatch({ type: 'startVoting' })}>
            Głosuj już
          </button>
        )}
      </div>
    </div>
  )
}

/** Impostor ujawnia się i zgaduje hasło. Bez limitu czasu, jedna próba. */
export function GuessModal({ s, dispatch, onClose }: { s: GameState; dispatch: Dispatch<Action>; onClose: () => void }) {
  const [who, setWho] = useState<string | null>(null)
  const [guess, setGuess] = useState('')
  const [notImp, setNotImp] = useState(false)
  const player = s.players.find((p) => p.id === who)

  const pick = (id: string) => {
    if (id !== s.impostorId) {
      sfx.error()
      setNotImp(true)
      return
    }
    sfx.impostor()
    setWho(id)
  }

  return (
    <Modal onClose={onClose}>
      <div className="reveal">
        {notImp ? (
          <>
            <h3 className="h2">To nie Ty jesteś impostorem 🙂</h3>
            <p className="muted">Tylko impostor może zgadywać hasło. Wracaj do gry.</p>
            <button className="btn" onClick={onClose}>
              Wracam
            </button>
          </>
        ) : !player ? (
          <>
            <h3 className="h2 blood">Impostor się ujawnia</h3>
            <p className="small">
              Jeśli jesteś impostorem, wskaż siebie i wpisz hasło. <b>Jedna próba</b>: trafisz — wygrywasz, pudło — przegrywasz.
            </p>
            <div className="pick-grid">
              {s.players.map((p) => (
                <button key={p.id} className="pick-card" onClick={() => pick(p.id)}>
                  <Avatar color={p.color} size={28} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <Avatar color={player.color} size={56} />
            <div className="reveal-name blood">{player.name} to impostor!</div>
            <p className="small">Nie ma limitu czasu. Zastanów się dobrze.</p>
            <input
              className="input wide"
              autoFocus
              placeholder="Twoje hasło…"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && guess.trim() && dispatch({ type: 'impostorGuess', playerId: player.id, guess })}
            />
            <button
              className="btn danger big"
              disabled={!guess.trim()}
              onClick={() => dispatch({ type: 'impostorGuess', playerId: player.id, guess })}
            >
              Zgaduję!
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}

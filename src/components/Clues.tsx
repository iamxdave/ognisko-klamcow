import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game/types'
import { clueRevealsWord } from '../game/text'
import { sfx } from '../audio/sfx'
import { Avatar, Modal, Plate } from './ui'
import { isHost, isOnline, nameOf, type Ctrl } from './ctrl'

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
      {s.clues.map((cl) => {
        const p = byId.get(cl.playerId)
        const sep = cl.round !== lastRound
        lastRound = cl.round
        return (
          <div key={cl.id}>
            {sep && <div className="chat-sep">— runda {cl.round} —</div>}
            <div className="chat-line">
              {p && <Avatar color={p.color} size={16} />}
              <b>{p?.name ?? '?'}:</b>
              {cl.text ? <span className="chat-text">„{cl.text}”</span> : <i className="muted">powiedział(a) na głos</i>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function CluePanel({ c, onGuess, onRecall }: { c: Ctrl; onGuess: () => void; onRecall: () => void }) {
  const { s, act, net } = c
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const current = s.players.find((p) => p.id === s.order[s.turn])
  const host = isHost(c)
  const myTurn = !net || current?.id === net.me

  useEffect(() => {
    setText('')
    setErr('')
    if (!s.cluesDone && myTurn) inputRef.current?.focus()
  }, [s.turn, s.round, s.cluesDone, myTurn])

  const send = (spoken: boolean) => {
    if (!spoken) {
      const t = text.trim()
      if (!t) return
      if (s.card?.word && clueRevealsWord(t, s.card.word)) {
        sfx.error()
        setErr('Ta podpowiedź zdradza hasło! Wymyśl coś innego.')
        return
      }
      sfx.send()
      act({ type: 'clue', text: t })
    } else {
      sfx.click()
      act({ type: 'clue', text: null })
    }
  }

  return (
    <div className="side-stack">
      <Plate>
        <div className="hud-row">
          <span className="pill">
            Runda {Math.min(s.round, s.totalRounds)}/{s.totalRounds}
          </span>
          {s.card?.category && <span className="pill dim">{s.card.category}</span>}
        </div>
        {!s.cluesDone && current ? (
          <>
            <div className={`now${net && myTurn ? ' mine' : ''}`}>
              <Avatar color={current.color} size={36} />
              <div>
                <div className="muted small">{net && myTurn ? 'Twoja kolej!' : 'Teraz podpowiada'}</div>
                <div className="now-name">{net && myTurn ? 'Ty' : current.name}</div>
              </div>
            </div>
            {myTurn ? (
              <>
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
              <>
                <p className="muted small">
                  {isOnline(c, current.id) ? `${current.name} myśli nad podpowiedzią…` : `${current.name} stracił(a) połączenie.`}
                </p>
                {host && (
                  <button className="btn ghost small" onClick={() => act({ type: 'clue', text: null })}>
                    Pomiń turę gracza {current.name}
                  </button>
                )}
              </>
            )}
          </>
        ) : (
          <div className="done">
            <p>
              <b>Wszyscy dali podpowiedzi.</b> Pogadajcie przy ognisku: kto kręci?
            </p>
            {host ? (
              <div className="row wrap">
                <button className="btn" onClick={() => act({ type: 'startVoting' })}>
                  Głosowanie ▶
                </button>
                <button className="btn ghost" onClick={() => act({ type: 'extraRound' })}>
                  + jeszcze jedna runda
                </button>
              </div>
            ) : (
              <p className="muted small">{nameOf(c, net?.hostId)} zdecyduje: głosowanie albo kolejna runda.</p>
            )}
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
        {!s.cluesDone && host && (
          <button className="btn ghost" onClick={() => act({ type: 'startVoting' })}>
            Głosuj już
          </button>
        )}
      </div>
    </div>
  )
}

/** Impostor ujawnia się i zgaduje hasło. Bez limitu czasu, jedna próba. */
export function GuessModal({ c, onClose }: { c: Ctrl; onClose: () => void }) {
  const { s, act, net } = c
  const [who, setWho] = useState<string | null>(null)
  const [guess, setGuess] = useState('')
  const [notImp, setNotImp] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const player = s.players.find((p) => p.id === (net ? net.me : who))
  const amImp = !!net && net.me === s.impostorId

  const pick = (id: string) => {
    if (id !== s.impostorId) {
      sfx.error()
      setNotImp(true)
      return
    }
    sfx.impostor()
    setWho(id)
  }

  const submit = () => guess.trim() && player && act({ type: 'impostorGuess', playerId: player.id, guess })

  const notImpostor = notImp || (net && !amImp)
  const showInput = net ? amImp && confirmed : !!player

  return (
    <Modal onClose={onClose}>
      <div className="reveal">
        {notImpostor ? (
          <>
            <h3 className="h2">To nie Ty jesteś impostorem 🙂</h3>
            <p className="muted">Tylko impostor może zgadywać hasło. Wracaj do gry.</p>
            <button className="btn" onClick={onClose}>
              Wracam
            </button>
          </>
        ) : net && !confirmed ? (
          <>
            <h3 className="h2 blood">Ujawnić się?</h3>
            <p className="small">
              Wszyscy zobaczą, że jesteś impostorem. <b>Jedna próba</b>: trafisz — wygrywasz, pudło — przegrywasz.
            </p>
            <div className="row center">
              <button className="btn ghost" onClick={onClose}>
                Jeszcze nie
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  sfx.impostor()
                  setConfirmed(true)
                }}
              >
                Tak, zgaduję
              </button>
            </div>
          </>
        ) : !showInput ? (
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
          player && (
            <>
              <Avatar color={player.color} size={56} />
              <div className="reveal-name blood">{net ? 'Twój strzał' : `${player.name} to impostor!`}</div>
              <p className="small">Nie ma limitu czasu. Zastanów się dobrze.</p>
              <input
                className="input wide"
                autoFocus
                placeholder="Twoje hasło…"
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
              />
              <button className="btn danger big" disabled={!guess.trim()} onClick={submit}>
                Zgaduję!
              </button>
            </>
          )
        )}
      </div>
    </Modal>
  )
}

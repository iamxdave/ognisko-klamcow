import { T } from './Pixel'
import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game/types'
import { clueRevealsWord } from '../game/text'
import { sfx } from '../audio/sfx'
import { Avatar, Modal, Plate } from './ui'
import { isHost, isOnline, nameOf, type Ctrl } from './ctrl'
import { L } from '../i18n'
import { COLORS, shade } from '../scene/sprites'

export function ChatLog({ s }: { s: GameState }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' })
  }, [s.clues.length])
  const byId = new Map(s.players.map((p) => [p.id, p]))
  let lastRound = 0
  return (
    <div className="chat" ref={ref}>
      {s.clues.length === 0 && <p className="muted small center">{L('Tu pojawią się podpowiedzi.', 'Clues will appear here.')}</p>}
      {s.clues.map((cl) => {
        const p = byId.get(cl.playerId)
        const sep = cl.round !== lastRound
        lastRound = cl.round
        return (
          <div key={cl.id}>
            {sep && (
              <div className="chat-sep">
                <span>{L('Runda', 'Round')} {cl.round}</span>
              </div>
            )}
            <div className="chat-line">
              {p && <Avatar skin={p} size={20} />}
              <b style={{ color: p && shade(COLORS[p.color % COLORS.length].base, 1.45) }}>{p?.name ?? '?'}</b>
              {cl.text ? (
                <span className="chat-text">{L(`„${cl.text}”`, `“${cl.text}”`)}</span>
              ) : (
                <i className="muted">{L('pominięto turę', 'turn skipped')}</i>
              )}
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

  const send = () => {
    const t = text.trim()
    if (!t) return
    if (s.card?.word && clueRevealsWord(t, s.card.word)) {
      sfx.error()
      setErr(L('Ta podpowiedź zdradza hasło! Wymyśl coś innego.', 'That clue gives the word away! Think of something else.'))
      return
    }
    sfx.send()
    act({ type: 'clue', text: t })
  }

  return (
    <div className="side-stack clue-stack">
      <Plate tone="lamp" className="turn-plate">
        <div className="hud-row clue-hud">
          <span className="pill">
            {L('Runda', 'Round')} {Math.min(s.round, s.totalRounds)}/{s.totalRounds}
          </span>
          {s.card?.category && <span className="pill dim">{s.card.category}</span>}
        </div>
        {!s.cluesDone && current ? (
          <>
            <div className={`now${net && myTurn ? ' mine' : ''}`}>
              <Avatar skin={current} size={36} />
              <div>
                <div className="muted small">{net && myTurn ? L('Twoja kolej!', 'Your turn!') : L('Teraz podpowiada', 'Now giving a clue')}</div>
                <div className="now-name">{net && myTurn ? L('Ty', 'You') : current.name}</div>
              </div>
            </div>
            {myTurn ? (
              <>
                <div className="row">
                  <input
                    ref={inputRef}
                    className="input grow"
                    placeholder={L('Twoja podpowiedź…', 'Your clue…')}
                    value={text}
                    maxLength={40}
                    onChange={(e) => {
                      setText(e.target.value)
                      setErr('')
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && send()}
                  />
                  <button className="btn" disabled={!text.trim()} onClick={() => send()}>
                    {L('Wyślij', 'Send')}
                  </button>
                </div>
                {err && <p className="err">{err}</p>}
              </>
            ) : (
              <>
                <p className="muted small">
                  {isOnline(c, current.id)
                    ? L(`${current.name} myśli nad podpowiedzią…`, `${current.name} is thinking of a clue…`)
                    : L(`${current.name} stracił(a) połączenie.`, `${current.name} lost connection.`)}
                </p>
                {host && (
                  <button className="btn ghost small" onClick={() => act({ type: 'clue', text: null })}>
                    {L(`Pomiń turę gracza ${current.name}`, `Skip ${current.name}’s turn`)}
                  </button>
                )}
              </>
            )}
          </>
        ) : (
          <div className="done">
            <p>
              <b>{L('Wszyscy dali podpowiedzi.', 'Everyone has given a clue.')}</b> {L('Pogadajcie przy ognisku: kto kręci?', 'Talk it over by the fire: who is bluffing?')}
            </p>
            {host ? (
              <div className="row wrap">
                <button className="btn" onClick={() => act({ type: 'startVoting' })}>
                  <T>{L('Głosowanie ▶', 'Vote ▶')}</T>
                </button>
                <button className="btn ghost" onClick={() => act({ type: 'extraRound' })}>
                  {L('+ jeszcze jedna runda', '+ one more round')}
                </button>
              </div>
            ) : (
              <p className="muted small">
                {L(`${nameOf(c, net?.hostId)} zdecyduje: głosowanie albo kolejna runda.`, `${nameOf(c, net?.hostId)} will decide: vote or another round.`)}
              </p>
            )}
          </div>
        )}
      </Plate>

      <Plate className="log-plate">
        <h2 className="h2">{L('Podpowiedzi', 'Clues')}</h2>
        <ChatLog s={s} />
        <div className="row wrap log-actions">
        <button className="btn danger" onClick={onGuess}>
          <T>{L('🗡 Zgaduję hasło', '🗡 I’ll guess the word')}</T>
        </button>
        <button className="btn ghost" onClick={onRecall}>
          <T>{L('👁 Moja karta', '👁 My card')}</T>
        </button>
        {!s.cluesDone && host && (
          <button className="btn ghost" onClick={() => act({ type: 'startVoting' })}>
            {L('Głosuj już', 'Vote now')}
          </button>
        )}
        </div>
      </Plate>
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
            <h3 className="h2">{L('To nie Ty jesteś impostorem 🙂', 'You are not the impostor 🙂')}</h3>
            <p className="muted">{L('Tylko impostor może zgadywać hasło. Wracaj do gry.', 'Only the impostor can guess the word. Back to the game.')}</p>
            <button className="btn" onClick={onClose}>
              {L('Wracam', 'Back')}
            </button>
          </>
        ) : net && !confirmed ? (
          <>
            <h3 className="h2 blood">{L('Ujawnić się?', 'Reveal yourself?')}</h3>
            <p className="small">
              {L('Wszyscy zobaczą, że jesteś impostorem.', 'Everyone will see you are the impostor.')} <b>{L('Jedna próba', 'One try')}</b>:{' '}
              {L('trafisz — wygrywasz, pudło — przegrywasz.', 'right — you win, wrong — you lose.')}
            </p>
            <div className="row center">
              <button className="btn ghost" onClick={onClose}>
                {L('Jeszcze nie', 'Not yet')}
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  sfx.impostor()
                  setConfirmed(true)
                }}
              >
                {L('Tak, zgaduję', 'Yes, I’ll guess')}
              </button>
            </div>
          </>
        ) : !showInput ? (
          <>
            <h3 className="h2 blood">{L('Impostor się ujawnia', 'The impostor reveals themselves')}</h3>
            <p className="small">
              {L('Jeśli jesteś impostorem, wskaż siebie i wpisz hasło.', 'If you are the impostor, pick yourself and type the word.')}{' '}
              <b>{L('Jedna próba', 'One try')}</b>: {L('trafisz — wygrywasz, pudło — przegrywasz.', 'right — you win, wrong — you lose.')}
            </p>
            <div className="pick-grid">
              {s.players.map((p) => (
                <button key={p.id} className="pick-card" onClick={() => pick(p.id)}>
                  <Avatar skin={p} size={28} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          player && (
            <>
              <Avatar skin={player} size={56} />
              <div className="reveal-name blood">
                {net ? L('Twój strzał', 'Your guess') : L(`${player.name} to impostor!`, `${player.name} is the impostor!`)}
              </div>
              <p className="small">{L('Nie ma limitu czasu. Zastanów się dobrze.', 'There is no time limit. Think it through.')}</p>
              <input
                className="input wide"
                autoFocus
                placeholder={L('Twoje hasło…', 'Your word…')}
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
              />
              <button className="btn danger big" disabled={!guess.trim()} onClick={submit}>
                {L('Zgaduję!', 'Guess!')}
              </button>
            </>
          )
        )}
      </div>
    </Modal>
  )
}

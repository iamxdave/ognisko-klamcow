import { useCallback, useEffect, useRef, useState } from 'react'
import type { Action } from '../game/types'
import { Stage } from '../scene/Stage'
import type { SceneMode } from '../scene/renderer'
import { sfx } from '../audio/sfx'
import { Lobby } from './Lobby'
import { OnlineReveal, RecallModal, RevealModal } from './Reveal'
import { CluePanel, GuessModal } from './Clues'
import { AccuseModal, LastChanceModal, VotePanel } from './Voting'
import { EndingPanel, ResultsPanel } from './Results'
import { Modal } from './ui'
import { isHost, type Ctrl } from './ctrl'

export interface UiPrefs {
  sound: boolean
  crt: boolean
  music: boolean
  musicVol: number
}

export function Topbar({
  ui,
  setUi,
  onLogo,
  children,
}: {
  ui: UiPrefs
  setUi: (f: (u: UiPrefs) => UiPrefs) => void
  onLogo?: () => void
  children?: React.ReactNode
}) {
  const [rules, setRules] = useState(false)
  return (
    <header className="topbar">
      <button className="logo" onClick={onLogo} title="Ognisko Kłamców">
        <span className="logo-fire" aria-hidden />
        Ognisko Kłamców
      </button>
      <div className="top-actions">
        {children}
        <button className="btn ghost small" onClick={() => setRules(true)}>
          Zasady
        </button>
        <button className="btn ghost small hide-sm" onClick={() => setUi((u) => ({ ...u, crt: !u.crt }))} title="Efekt kineskopu">
          CRT {ui.crt ? 'wł.' : 'wył.'}
        </button>
        <div className="music-ctl">
          <button className="btn ghost small" onClick={() => setUi((u) => ({ ...u, music: !u.music }))} title="Muzyka">
            {ui.music ? '♫ muzyka' : '♫ wył.'}
          </button>
          {ui.music && (
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={ui.musicVol}
              aria-label="Głośność muzyki"
              onChange={(e) => setUi((u) => ({ ...u, musicVol: Number(e.target.value) }))}
            />
          )}
        </div>
        <button className="btn ghost small" onClick={() => setUi((u) => ({ ...u, sound: !u.sound }))} title="Dźwięk">
          {ui.sound ? '♪ wł.' : '♪ wył.'}
        </button>
      </div>
      {rules && <RulesModal onClose={() => setRules(false)} />}
    </header>
  )
}

export function Game({
  c,
  ui,
  setUi,
  onStart,
  onQuit,
}: {
  c: Ctrl
  ui: UiPrefs
  setUi: (f: (u: UiPrefs) => UiPrefs) => void
  onStart: () => void
  onQuit: () => void
}) {
  const { s, act, net } = c
  const [guessOpen, setGuessOpen] = useState(false)
  const [recallOpen, setRecallOpen] = useState(false)
  const [accuseId, setAccuseId] = useState<string | null>(null)
  const [confirmQuit, setConfirmQuit] = useState(false)

  useEffect(() => {
    setGuessOpen(false)
    setRecallOpen(false)
    setAccuseId(null)
  }, [s.phase])

  const prevTurn = useRef('')
  useEffect(() => {
    const key = `${s.gameNo}:${s.phase}:${s.round}:${s.turn}:${s.cluesDone}`
    if (s.phase === 'clues' && !s.cluesDone && prevTurn.current && prevTurn.current !== key) {
      sfx.turn()
      if (net && s.order[s.turn] === net.me) navigator.vibrate?.([120, 60, 120])
    }
    prevTurn.current = key
  }, [s.gameNo, s.phase, s.round, s.turn, s.cluesDone, s.order, net])

  const prevPhase = useRef(s.phase)
  useEffect(() => {
    if (prevPhase.current === 'ending' && s.phase === 'results') {
      if (s.outcome?.winner === 'crew') sfx.win()
      else sfx.lose()
    }
    prevPhase.current = s.phase
  }, [s.phase, s.outcome])

  const onEnd = useCallback(() => act({ type: 'endingDone' } as Action), [act])

  const mode: SceneMode =
    (s.phase === 'ending' || s.phase === 'results') && s.outcome ? (s.outcome.winner === 'impostor' ? 'kill' : 'caught') : 'idle'
  const turnId = s.phase === 'clues' && !s.cluesDone ? s.order[s.turn] : null
  const lastClue = [...s.clues].reverse().find((cl) => cl.text)
  const bubble =
    (s.phase === 'clues' || s.phase === 'voting') && lastClue?.text ? { playerId: lastClue.playerId, text: lastClue.text, key: lastClue.id } : null
  const inGame = s.phase !== 'lobby' && s.phase !== 'results'

  return (
    <div className="app">
      <Topbar ui={ui} setUi={setUi} onLogo={() => setConfirmQuit(true)}>
        {net && (
          <span className={`pill hide-sm ${net.status === 'open' ? 'dim' : 'blood-bg'}`} title="Kod pokoju">
            {net.status === 'open' ? `Pokój ${net.code}` : 'Łączenie…'}
          </span>
        )}
        {!net && s.phase !== 'lobby' && <span className="pill dim hide-sm">Gra #{s.gameNo}</span>}
        <button className="btn ghost small" onClick={() => setConfirmQuit(true)} title={net ? 'Opuść pokój' : 'Menu'}>
          ✕
        </button>
      </Topbar>

      <main className="main">
        <section className="stage-col">
          <Stage
            players={s.players}
            turnId={turnId}
            impostorId={mode === 'idle' ? null : s.impostorId}
            mode={mode}
            instant={s.phase === 'results'}
            markedId={s.phase === 'lastChance' ? s.eliminatedId : null}
            bubble={bubble}
            pickable={s.phase === 'voting' && s.settings.voteMode === 'open' && isHost(c)}
            onPick={(id) => setAccuseId(id)}
            onEnd={onEnd}
            crt={ui.crt}
            meId={net?.me ?? null}
          />
          {s.phase === 'lobby' && (
            <div className="intro">
              <p>
                <b>Jedna osoba przy ognisku nie zna hasła.</b> Reszta je zna. Po kolei dajecie podpowiedzi — na czacie albo na głos. Na końcu
                głosujecie, kto jest impostorem. Impostor może w każdej chwili spróbować odgadnąć hasło.
              </p>
            </div>
          )}
        </section>

        <aside className="side">
          {s.phase === 'lobby' && <Lobby c={c} onStart={onStart} />}
          {s.phase === 'reveal' && (
            <div className="side-stack">
              <div className="plate">
                <h2 className="h2">Rozdawanie kart</h2>
                <p className="small">Każdy sprawdza swoją rolę.</p>
              </div>
            </div>
          )}
          {s.phase === 'clues' && <CluePanel c={c} onGuess={() => setGuessOpen(true)} onRecall={() => setRecallOpen(true)} />}
          {(s.phase === 'voting' || s.phase === 'lastChance') && (
            <VotePanel c={c} onGuess={() => setGuessOpen(true)} onAccuse={setAccuseId} />
          )}
          {s.phase === 'ending' && <EndingPanel s={s} onSkip={onEnd} />}
          {s.phase === 'results' && <ResultsPanel c={c} onNext={onStart} />}
        </aside>
      </main>

      {s.phase === 'reveal' && (net ? <OnlineReveal c={c} /> : <RevealModal c={c} />)}
      {s.phase === 'lastChance' && <LastChanceModal c={c} />}
      {guessOpen && <GuessModal c={c} onClose={() => setGuessOpen(false)} />}
      {recallOpen && <RecallModal c={c} onClose={() => setRecallOpen(false)} />}
      {accuseId && <AccuseModal c={c} targetId={accuseId} onClose={() => setAccuseId(null)} />}
      {confirmQuit && (
        <Modal onClose={() => setConfirmQuit(false)}>
          <div className="reveal">
            <h3 className="h2">{net ? 'Opuścić pokój?' : 'Wyjść do menu?'}</h3>
            <p className="muted small">
              {net
                ? inGame
                  ? 'Trwa gra — możesz wrócić tym samym linkiem i zająć swoje miejsce.'
                  : 'Zwolnisz miejsce przy ognisku.'
                : 'Gracze i punkty zostaną zapamiętane.'}
            </p>
            <div className="row center">
              <button className="btn ghost" onClick={() => setConfirmQuit(false)}>
                Zostaję
              </button>
              {!net && s.phase !== 'lobby' && (
                <button
                  className="btn ghost"
                  onClick={() => {
                    act({ type: 'toLobby' })
                    setConfirmQuit(false)
                  }}
                >
                  Do listy graczy
                </button>
              )}
              <button
                className="btn danger"
                onClick={() => {
                  if (net && !inGame) act({ type: 'removePlayer', id: net.me })
                  setConfirmQuit(false)
                  onQuit()
                }}
              >
                {net ? 'Opuść' : 'Menu główne'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} wide>
      <div className="rules">
        <h3 className="h2">Jak się gra</h3>
        <ol>
          <li>
            <b>Karty.</b> Wszyscy dostają to samo hasło — oprócz <span className="blood">impostora</span>, który go nie zna (opcjonalnie widzi
            kategorię albo skojarzenie).
          </li>
          <li>
            <b>Podpowiedzi.</b> Zaczyna losowa osoba, potem kolejka idzie w kółko. Podpowiedź wpisujesz na czacie albo mówisz na głos i klikasz
            „dalej”. Podpowiedź nie może zawierać hasła.
          </li>
          <li>
            <b>Zgadywanie.</b> Impostor w każdej chwili może się ujawnić i wpisać hasło — bez limitu czasu, ale tylko raz. Trafi — wygrywa.
            Pudło — przegrywa.
          </li>
          <li>
            <b>Głosowanie.</b> Po rundach głosujecie. Najwięcej głosów = wygnanie. Remis = impostor ucieka.
          </li>
          <li>
            <b>Ostatnia szansa.</b> Złapany impostor może jeszcze zgadnąć hasło (jeśli włączone w zasadach).
          </li>
        </ol>
        <p className="small">
          <b>Online:</b> gospodarz tworzy pokój i wysyła znajomym kod lub link. Każdy gra na swoim telefonie albo komputerze — można siedzieć razem
          i mówić podpowiedzi na głos albo grać zdalnie przez czat.
        </p>
        <p className="muted small">Jeśli impostor wygra… lepiej nie siedzieć przy ognisku.</p>
        <button className="btn" onClick={onClose}>
          Rozumiem
        </button>
      </div>
    </Modal>
  )
}

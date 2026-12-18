import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { createStartAction, loadState, reducer, saveState } from './game/engine'
import { Stage } from './scene/Stage'
import type { SceneMode } from './scene/renderer'
import { setSoundEnabled, sfx, unlockAudio } from './audio/sfx'
import { Lobby } from './components/Lobby'
import { RecallModal, RevealModal } from './components/Reveal'
import { CluePanel, GuessModal } from './components/Clues'
import { AccuseModal, LastChanceModal, VotePanel } from './components/Voting'
import { EndingPanel, ResultsPanel } from './components/Results'
import { Modal } from './components/ui'

const UI_KEY = 'ognisko-klamcow:ui:v1'

function loadUi(): { sound: boolean; crt: boolean } {
  try {
    return { sound: true, crt: true, ...JSON.parse(localStorage.getItem(UI_KEY) ?? '{}') }
  } catch {
    return { sound: true, crt: true }
  }
}

export default function App() {
  const [s, dispatch] = useReducer(reducer, undefined, loadState)
  const [ui, setUi] = useState(loadUi)
  const [guessOpen, setGuessOpen] = useState(false)
  const [recallOpen, setRecallOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [accuseId, setAccuseId] = useState<string | null>(null)
  const [confirmQuit, setConfirmQuit] = useState(false)

  useEffect(() => saveState(s), [s])
  useEffect(() => {
    localStorage.setItem(UI_KEY, JSON.stringify(ui))
    setSoundEnabled(ui.sound)
  }, [ui])

  useEffect(() => {
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  // zamknij okienka przy zmianie fazy
  useEffect(() => {
    setGuessOpen(false)
    setRecallOpen(false)
    setAccuseId(null)
  }, [s.phase])

  const prevTurn = useRef('')
  useEffect(() => {
    const key = `${s.phase}:${s.round}:${s.turn}:${s.cluesDone}`
    if (s.phase === 'clues' && !s.cluesDone && prevTurn.current && prevTurn.current !== key) sfx.turn()
    prevTurn.current = key
  }, [s.phase, s.round, s.turn, s.cluesDone])

  const prevPhase = useRef(s.phase)
  useEffect(() => {
    if (prevPhase.current === 'ending' && s.phase === 'results') {
      if (s.outcome?.winner === 'crew') sfx.win()
      else sfx.lose()
    }
    prevPhase.current = s.phase
  }, [s.phase, s.outcome])

  const start = () => {
    const a = createStartAction(s)
    if (a) {
      sfx.click()
      dispatch(a)
    }
  }

  const onEnd = useCallback(() => dispatch({ type: 'endingDone' }), [])

  const inGame = s.phase !== 'lobby'
  const mode: SceneMode =
    (s.phase === 'ending' || s.phase === 'results') && s.outcome ? (s.outcome.winner === 'impostor' ? 'kill' : 'caught') : 'idle'
  const turnId = s.phase === 'clues' && !s.cluesDone ? s.order[s.turn] : null
  const lastClue = [...s.clues].reverse().find((c) => c.text)
  const bubble =
    (s.phase === 'clues' || s.phase === 'voting') && lastClue?.text ? { playerId: lastClue.playerId, text: lastClue.text, key: lastClue.id } : null

  return (
    <div className="app">
      <header className="topbar">
        <button className="logo" onClick={() => (inGame ? setConfirmQuit(true) : undefined)} title="Ognisko Kłamców">
          <span className="logo-fire" aria-hidden />
          Ognisko Kłamców
        </button>
        <div className="top-actions">
          {inGame && <span className="pill dim hide-sm">Gra #{s.gameNo}</span>}
          <button className="btn ghost small" onClick={() => setRulesOpen(true)}>
            Zasady
          </button>
          <button className="btn ghost small" onClick={() => setUi((u) => ({ ...u, crt: !u.crt }))} title="Efekt kineskopu">
            CRT {ui.crt ? 'wł.' : 'wył.'}
          </button>
          <button className="btn ghost small" onClick={() => setUi((u) => ({ ...u, sound: !u.sound }))} title="Dźwięk">
            {ui.sound ? '♪ wł.' : '♪ wył.'}
          </button>
          {inGame && (
            <button className="btn ghost small" onClick={() => setConfirmQuit(true)}>
              ✕
            </button>
          )}
        </div>
      </header>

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
            pickable={s.phase === 'voting' && s.settings.voteMode === 'open'}
            onPick={(id) => setAccuseId(id)}
            onEnd={onEnd}
            crt={ui.crt}
          />
          {s.phase === 'lobby' && (
            <div className="intro">
              <p>
                <b>Jedna osoba przy ognisku nie zna hasła.</b> Reszta je zna. Po kolei dajecie podpowiedzi — na czacie albo na głos.
                Na końcu głosujecie, kto jest impostorem. Impostor może w każdej chwili spróbować odgadnąć hasło.
              </p>
            </div>
          )}
        </section>

        <aside className="side">
          {s.phase === 'lobby' && <Lobby s={s} dispatch={dispatch} onStart={start} />}
          {s.phase === 'reveal' && (
            <div className="side-stack">
              <div className="plate">
                <h2 className="h2">Rozdawanie kart</h2>
                <p className="small">Każdy po kolei sprawdza swoją rolę.</p>
              </div>
            </div>
          )}
          {s.phase === 'clues' && (
            <CluePanel s={s} dispatch={dispatch} onGuess={() => setGuessOpen(true)} onRecall={() => setRecallOpen(true)} />
          )}
          {(s.phase === 'voting' || s.phase === 'lastChance') && (
            <VotePanel s={s} dispatch={dispatch} onGuess={() => setGuessOpen(true)} onAccuse={setAccuseId} />
          )}
          {s.phase === 'ending' && <EndingPanel s={s} onSkip={onEnd} />}
          {s.phase === 'results' && <ResultsPanel s={s} dispatch={dispatch} onNext={start} />}
        </aside>
      </main>

      {s.phase === 'reveal' && <RevealModal s={s} dispatch={dispatch} />}
      {s.phase === 'lastChance' && <LastChanceModal s={s} dispatch={dispatch} />}
      {guessOpen && <GuessModal s={s} dispatch={dispatch} onClose={() => setGuessOpen(false)} />}
      {recallOpen && <RecallModal s={s} onClose={() => setRecallOpen(false)} />}
      {accuseId && <AccuseModal s={s} targetId={accuseId} dispatch={dispatch} onClose={() => setAccuseId(null)} />}
      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
      {confirmQuit && (
        <Modal onClose={() => setConfirmQuit(false)}>
          <div className="reveal">
            <h3 className="h2">Przerwać grę?</h3>
            <p className="muted small">Wrócicie do listy graczy. Punkty zostają.</p>
            <div className="row center">
              <button className="btn ghost" onClick={() => setConfirmQuit(false)}>
                Gramy dalej
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  dispatch({ type: 'toLobby' })
                  setConfirmQuit(false)
                }}
              >
                Zgaś ognisko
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
            <b>Karty.</b> Każdy po kolei sprawdza swoją kartę. Wszyscy dostają to samo hasło — oprócz <span className="blood">impostora</span>,
            który go nie zna (opcjonalnie widzi kategorię albo skojarzenie).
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
            <b>Głosowanie.</b> Po rundach głosujecie (tajnie po kolei albo wspólnie). Najwięcej głosów = wygnanie. Remis = impostor ucieka.
          </li>
          <li>
            <b>Ostatnia szansa.</b> Złapany impostor może jeszcze zgadnąć hasło (jeśli włączone w zasadach).
          </li>
        </ol>
        <p className="muted small">Jeśli impostor wygra… lepiej nie siedzieć przy ognisku.</p>
        <button className="btn" onClick={onClose}>
          Rozumiem
        </button>
      </div>
    </Modal>
  )
}

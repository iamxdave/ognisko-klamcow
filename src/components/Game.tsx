import { PixelTitle, T } from './Pixel'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Action } from '../game/types'
import { Stage, useUiScale, useWide } from '../scene/Stage'
import type { SceneMode } from '../scene/renderer'
import { setMusicMood, sfx } from '../audio/sfx'
import { saveSkin } from '../game/storage'
import { Lobby } from './Lobby'
import { LookEditor } from './LookEditor'
import { OnlineReveal, RecallModal, RevealModal } from './Reveal'
import { CluePanel, GuessModal } from './Clues'
import { AccuseModal, LastChanceModal, VotePanel } from './Voting'
import { EndingPanel, ResultsPanel } from './Results'
import { Modal } from './ui'
import { isHost, type Ctrl } from './ctrl'
import { L, type Lang } from '../i18n'

/** Szerokość (px) zostawiona po lewej na tabliczki w szerokim układzie: kolumna z marginesem, bez zapasu. */
export const SIDE_RESERVE = 360

export interface UiPrefs {
  sound: boolean
  crt: boolean
  music: boolean
  musicVol: number
  sfxVol: number
  lang: Lang
}

export function Topbar({
  ui,
  setUi,
  onLogo,
  noLogo,
  mid,
  children,
}: {
  ui: UiPrefs
  setUi: (f: (u: UiPrefs) => UiPrefs) => void
  onLogo?: () => void
  /** bez logo po lewej (na ekranie startowym tytuł jest duży, nad polaną) */
  noLogo?: boolean
  /** środek paska: pokój, runda, kategoria */
  mid?: React.ReactNode
  children?: React.ReactNode
}) {
  const [rules, setRules] = useState(false)
  return (
    <header className="topbar">
      {noLogo ? (
        <span />
      ) : (
        <button className="logo" onClick={onLogo} title={L('Ognisko Kłamców', 'Liars’ Campfire')}>
          <span className="logo-fire" aria-hidden />
          {L('Ognisko Kłamców', 'Liars’ Campfire')}
        </button>
      )}
      {mid && <div className="top-mid hide-sm">{mid}</div>}
      <div className="top-actions">
        <button
          className="btn ghost small"
          onClick={() => setUi((u) => ({ ...u, lang: u.lang === 'en' ? 'pl' : 'en' }))}
          title={L('Change language to English', 'Zmień język na polski')}
        >
          {ui.lang === 'en' ? 'PL' : 'EN'}
        </button>
        <button className="btn ghost small" onClick={() => setRules(true)}>
          {L('Zasady', 'Rules')}
        </button>
        <SoundMenu ui={ui} setUi={setUi} />
        {children}
      </div>
      {rules && <RulesModal onClose={() => setRules(false)} />}
    </header>
  )
}

/** Muzyka, efekty i CRT schowane pod jednym przyciskiem. */
function SoundMenu({ ui, setUi }: { ui: UiPrefs; setUi: (f: (u: UiPrefs) => UiPrefs) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  const muted = !ui.music && !ui.sound
  return (
    <div className="sound-menu" ref={ref}>
      <button className={`btn ghost small${open ? ' on' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <T>{muted ? '🔇' : '🔊'}</T>
        <span className="sound-label"> {L('Dźwięk', 'Sound')}</span> <T>▾</T>
      </button>
      {open && (
        <div className="sound-pop plate">
          <div className="music-ctl">
            <button className="btn ghost small" onClick={() => setUi((u) => ({ ...u, music: !u.music }))} title={L('Muzyka', 'Music')}>
              {ui.music ? L('♫ muzyka', '♫ music') : L('♫ wył.', '♫ off')}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={ui.musicVol}
              disabled={!ui.music}
              aria-label={L('Głośność muzyki', 'Music volume')}
              onChange={(e) => setUi((u) => ({ ...u, musicVol: Number(e.target.value) }))}
            />
          </div>
          <div className="music-ctl">
            <button className="btn ghost small" onClick={() => setUi((u) => ({ ...u, sound: !u.sound }))} title={L('Efekty dźwiękowe', 'Sound effects')}>
              {ui.sound ? L('♪ efekty', '♪ effects') : L('♪ wył.', '♪ off')}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={ui.sfxVol}
              disabled={!ui.sound}
              aria-label={L('Głośność efektów', 'Effects volume')}
              onChange={(e) => setUi((u) => ({ ...u, sfxVol: Number(e.target.value) }))}
            />
          </div>
          <button className="btn ghost small" onClick={() => setUi((u) => ({ ...u, crt: !u.crt }))} title={L('Efekt kineskopu', 'CRT effect')}>
            CRT {ui.crt ? L('wł.', 'on') : L('wył.', 'off')}
          </button>
        </div>
      )}
    </div>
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
  const wide = useWide()
  const uiScale = useUiScale()
  const [guessOpen, setGuessOpen] = useState(false)
  const [recallOpen, setRecallOpen] = useState(false)
  /** czyj wygląd jest właśnie zmieniany (lobby) */
  const [lookId, setLookId] = useState<string | null>(null)
  const looked = s.phase === 'lobby' ? s.players.find((p) => p.id === lookId) : undefined
  const [accuseId, setAccuseId] = useState<string | null>(null)
  const [confirmQuit, setConfirmQuit] = useState(false)
  /** tajne głosowanie: kto teraz głosuje na tym urządzeniu i na kogo wskazał (czeka na zatwierdzenie) */
  const [voterId, setVoterId] = useState<string | null>(null)

  useEffect(() => {
    setGuessOpen(false)
    setRecallOpen(false)
    setLookId(null)
    setAccuseId(null)
    setVoterId(null)
    setMusicMood(s.phase === 'voting' ? 'voting' : 'calm')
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

  // przełączenie języka interfejsu w lobby zmienia też język haseł (gospodarz); świeży stół dostaje język od razu
  const prevLang = useRef<Lang | null>(null)
  useEffect(() => {
    const changed = prevLang.current !== null && prevLang.current !== ui.lang
    const fresh = prevLang.current === null && s.gameNo === 0
    prevLang.current = ui.lang
    if ((changed || fresh) && s.phase === 'lobby' && isHost(c) && s.settings.lang !== ui.lang) act({ type: 'settings', patch: { lang: ui.lang } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.lang])

  const closeLook = useCallback(() => setLookId(null), [])
  const onEnd = useCallback(() => act({ type: 'endingDone' } as Action), [act])

  const mode: SceneMode =
    (s.phase === 'ending' || s.phase === 'results') && s.outcome ? (s.outcome.winner === 'impostor' ? 'kill' : 'caught') : 'idle'
  const turnId = s.phase === 'clues' && !s.cluesDone ? s.order[s.turn] : null
  const lastClue = [...s.clues].reverse().find((cl) => cl.text)
  const bubble =
    (s.phase === 'clues' || s.phase === 'voting') && lastClue?.text ? { playerId: lastClue.playerId, text: lastClue.text, key: lastClue.id } : null
  const inGame = s.phase !== 'lobby' && s.phase !== 'results'
  // po najechaniu na gracza, który już dał podpowiedź w bieżącej rundzie, nad nim pojawia się: „Imię mówi: „…””
  const peek: Record<string, string> = {}
  if (s.phase === 'clues' || s.phase === 'voting')
    for (const cl of s.clues)
      if (cl.round === s.round) peek[cl.playerId] = cl.text ? L(`„${cl.text}”`, `“${cl.text}”`) : L('(pominięto turę)', '(turn skipped)')

  // wskazywanie na scenie: przy tajnym głosowaniu ten, kto właśnie głosuje, a przy wspólnym (jedno urządzenie) ktokolwiek
  const secret = !!net || s.settings.voteMode === 'secret'
  // głos można zmieniać, dopóki wszyscy nie zagłosują (online); oddaje się go od razu, bez zatwierdzania
  const castingId = secret ? (net ? net.me : voterId) : null
  const scenePick = s.phase === 'voting' && !accuseId ? (secret ? castingId !== null : true) : false
  const castVote = (targetId: string) => {
    const v = net ? net.me : voterId
    if (!v || targetId === v || s.votes[v] === targetId) return
    sfx.vote()
    act({ type: 'vote', voterId: v, targetId })
    if (!net) setVoterId(null)
  }

  const stage = (
    <Stage
      players={s.players}
      turnId={turnId}
      impostorId={mode === 'idle' ? null : s.impostorId}
      mode={mode}
      instant={s.phase === 'results'}
      markedId={s.phase === 'lastChance' ? s.eliminatedId : null}
      bubble={bubble}
      pickable={scenePick}
      pickExclude={castingId}
      interactive={s.phase === 'clues' || s.phase === 'voting'}
      peek={s.phase === 'clues' || s.phase === 'voting' ? peek : undefined}
      onPick={(id) => (secret ? castVote(id) : setAccuseId(id))}
      onEnd={onEnd}
      onEdit={s.phase === 'lobby' ? setLookId : undefined}
      crt={ui.crt}
      meId={net?.me ?? null}
      wide={wide ? { reserve: Math.round(SIDE_RESERVE * uiScale) } : undefined}
    />
  )

  const panels = (
    <>
      {s.phase === 'lobby' && <Lobby c={c} onStart={onStart} onLook={setLookId} />}
      {s.phase === 'reveal' && (
        <div className="side-stack">
          <div className="plate">
            <h2 className="h2">{L('Rozdawanie kart', 'Dealing cards')}</h2>
            <p className="small">{L('Każdy sprawdza swoją rolę.', 'Everyone checks their role.')}</p>
          </div>
        </div>
      )}
      {s.phase === 'clues' && <CluePanel c={c} onGuess={() => setGuessOpen(true)} onRecall={() => setRecallOpen(true)} />}
      {(s.phase === 'voting' || s.phase === 'lastChance') && (
        <VotePanel
          c={c}
          onGuess={() => setGuessOpen(true)}
          onAccuse={setAccuseId}
          voterId={voterId}
          setVoterId={setVoterId}
          onVote={castVote}
        />
      )}
      {s.phase === 'ending' && <EndingPanel s={s} onSkip={onEnd} />}
      {s.phase === 'results' && <ResultsPanel c={c} onNext={onStart} />}
    </>
  )

  const roomPill = net && (
    <span className={`pill ${net.status === 'open' ? 'dim' : 'blood-bg'}`} title={L('Kod pokoju', 'Room code')}>
      {net.status === 'open' ? `${L('Pokój', 'Room')} ${net.code}` : L('Łączenie…', 'Connecting…')}
    </span>
  )
  const mid = (
    <>
      {roomPill}
      {!net && s.phase !== 'lobby' && (
        <span className="pill dim">
          {L('Gra', 'Game')} #{s.gameNo}
        </span>
      )}
      {net && s.phase === 'lobby' && (
        <span className="pill dim">
          {s.players.length} {L('przy ognisku', 'at the fire')}
        </span>
      )}
      {wide && s.phase === 'clues' && (
        <span className="pill">
          {L('Runda', 'Round')} {Math.min(s.round, s.totalRounds)}/{s.totalRounds}
        </span>
      )}
      {wide && (s.phase === 'clues' || s.phase === 'voting') && s.card?.category && <span className="pill dim">{s.card.category}</span>}
    </>
  )

  return (
    <div className={`app${wide ? ' wide' : ''}`} style={wide ? ({ '--ui': uiScale } as React.CSSProperties) : undefined}>
      {wide && <div className="xbg">{stage}</div>}
      <Topbar ui={ui} setUi={setUi} onLogo={() => setConfirmQuit(true)} mid={mid}>
        <button className="btn ghost small" onClick={() => setConfirmQuit(true)} title={net ? L('Opuść pokój', 'Leave room') : 'Menu'}>
          <T>✕</T>
        </button>
      </Topbar>

      {wide && s.phase === 'results' && s.outcome && (
        <div className="home-title result-title">
          <PixelTitle
            key={s.outcome.winner}
            tone={s.outcome.winner === 'crew' ? 'fire' : 'blood'}
            label={s.outcome.winner === 'crew' ? L('WYGRYWA OGNISKO', 'THE CAMPFIRE WINS') : L('WYGRYWA IMPOSTOR', 'THE IMPOSTOR WINS')}
            lines={[{ t: L('WYGRYWA', 'WINNER:'), s: 20 }, { t: s.outcome.winner === 'crew' ? L('OGNISKO', 'CAMPFIRE') : 'IMPOSTOR', s: 40 }]}
          />
        </div>
      )}
      {wide ? (
        <aside className={`side${s.phase === 'lobby' ? ' with-foot' : ''}`}>{panels}</aside>
      ) : (
        <main className="main">
          <section className="stage-col">
            {stage}
            {s.phase === 'lobby' && (
              <div className="intro">
                <p>
                  <b>{L('Jedna osoba przy ognisku nie zna hasła.', 'One person at the campfire doesn’t know the secret word.')}</b>{' '}
                  {L(
                    'Reszta je zna. Po kolei wpisujecie podpowiedzi na czacie. Na końcu głosujecie, kto jest impostorem. Impostor może w każdej chwili spróbować odgadnąć hasło.',
                    'Everyone else does. Take turns typing clues in the chat. At the end you vote on who the impostor is. The impostor can try to guess the word at any moment.',
                  )}
                </p>
              </div>
            )}
          </section>
          <aside className="side">{panels}</aside>
        </main>
      )}

      {looked && (
        <LookEditor
          key={looked.id}
          player={looked}
          players={s.players}
          onSwitch={net ? undefined : setLookId}
          onChange={(skin) => {
            act({ type: 'look', id: looked.id, skin })
            // online każdy ustawia tylko siebie, więc ta przeglądarka zapamięta wygląd na następny pokój
            if (net) saveSkin(skin)
          }}
          onClose={closeLook}
        />
      )}
      {s.phase === 'reveal' && (net ? <OnlineReveal c={c} /> : <RevealModal c={c} />)}
      {s.phase === 'lastChance' && <LastChanceModal c={c} />}
      {guessOpen && <GuessModal c={c} onClose={() => setGuessOpen(false)} />}
      {recallOpen && <RecallModal c={c} onClose={() => setRecallOpen(false)} />}
      {accuseId && <AccuseModal c={c} targetId={accuseId} onClose={() => setAccuseId(null)} />}
      {confirmQuit && (
        <Modal onClose={() => setConfirmQuit(false)}>
          <div className="reveal">
            <h3 className="h2">{net ? L('Opuścić pokój?', 'Leave the room?') : L('Wyjść do menu?', 'Back to the menu?')}</h3>
            <p className="muted small">
              {net
                ? inGame
                  ? L('Trwa gra — możesz wrócić tym samym linkiem i zająć swoje miejsce.', 'A game is on — you can come back with the same link and take your seat.')
                  : L('Zwolnisz miejsce przy ognisku.', 'You will free your seat at the fire.')
                : L('Gracze i punkty zostaną zapamiętane.', 'Players and points will be remembered.')}
            </p>
            <div className="row center">
              <button className="btn ghost" onClick={() => setConfirmQuit(false)}>
                {L('Zostaję', 'Stay')}
              </button>
              {!net && s.phase !== 'lobby' && (
                <button
                  className="btn ghost"
                  onClick={() => {
                    act({ type: 'toLobby' })
                    setConfirmQuit(false)
                  }}
                >
                  {L('Do listy graczy', 'To the player list')}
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
                {net ? L('Opuść', 'Leave') : L('Menu główne', 'Main menu')}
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
        <h3 className="h2">{L('Jak się gra', 'How to play')}</h3>
        <ol>
          <li>
            <b>{L('Karty.', 'Cards.')}</b>{' '}
            {L(
              'Wszyscy dostają to samo hasło — oprócz impostora, który go nie zna (opcjonalnie widzi kategorię albo skojarzenie).',
              'Everyone gets the same secret word — except the impostor, who doesn’t know it (optionally they see the category or an association).',
            )}
          </li>
          <li>
            <b>{L('Podpowiedzi.', 'Clues.')}</b>{' '}
            {L(
              'Zaczyna losowa osoba, potem kolejka idzie w kółko. Podpowiedź wpisujesz na czacie. Podpowiedź nie może zawierać hasła.',
              'A random person starts, then the turn goes around the circle. Type your clue in the chat. A clue can’t contain the word.',
            )}
          </li>
          <li>
            <b>{L('Zgadywanie.', 'Guessing.')}</b>{' '}
            {L(
              'Impostor w każdej chwili może się ujawnić i wpisać hasło — bez limitu czasu, ale tylko raz. Trafi — wygrywa. Pudło — przegrywa.',
              'The impostor can reveal themselves at any moment and type the word — no time limit, but only once. Right — they win. Wrong — they lose.',
            )}
          </li>
          <li>
            <b>{L('Głosowanie.', 'Voting.')}</b>{' '}
            {L(
              'Po rundach głosujecie. Najwięcej głosów = wygnanie. Remis = impostor ucieka.',
              'After the rounds you vote. Most votes = banished. A tie = the impostor escapes.',
            )}
          </li>
          <li>
            <b>{L('Ostatnia szansa.', 'Last chance.')}</b>{' '}
            {L(
              'Złapany impostor może jeszcze zgadnąć hasło (jeśli włączone w zasadach).',
              'A caught impostor can still guess the word (if enabled in the rules).',
            )}
          </li>
        </ol>
        <p className="small">
          <b>Online:</b>{' '}
          {L(
            'gospodarz tworzy pokój i wysyła znajomym kod lub link. Każdy gra na swoim telefonie albo komputerze — można siedzieć razem przy jednym stole albo grać zdalnie.',
            'the host creates a room and sends friends the code or link. Everyone plays on their own phone or computer — sit together at one table or play remotely.',
          )}
        </p>
        <p className="muted small">{L('Jeśli impostor wygra… lepiej nie siedzieć przy ognisku.', 'If the impostor wins… better not to stay by the fire.')}</p>
        <button className="btn" onClick={onClose}>
          {L('Rozumiem', 'Got it')}
        </button>
      </div>
    </Modal>
  )
}

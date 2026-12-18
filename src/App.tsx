import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import { createStartAction, reducer } from './game/engine'
import { loadState, saveState } from './game/storage'
import type { Action } from './game/types'
import { setMusic, setSoundEnabled, sfx, unlockAudio } from './audio/sfx'
import { normalizeCode, CODE_LENGTH } from './net/protocol'
import { useRoom } from './net/useRoom'
import { Game, Topbar, type UiPrefs } from './components/Game'
import { Home } from './components/Home'
import { Plate } from './components/ui'
import type { Ctrl } from './components/ctrl'

const UI_KEY = 'ognisko-klamcow:ui:v1'
const SESSION_KEY = 'ognisko-klamcow:session'

type Mode = { kind: 'home' } | { kind: 'local' } | { kind: 'online'; code: string; name: string }

function loadUi(): UiPrefs {
  try {
    return { sound: true, crt: true, music: true, musicVol: 0.5, ...JSON.parse(localStorage.getItem(UI_KEY) ?? '{}') }
  } catch {
    return { sound: true, crt: true, music: true, musicVol: 0.5 }
  }
}

function urlCode(): string {
  const c = normalizeCode(new URLSearchParams(location.search).get('pokoj') ?? '')
  return c.length === CODE_LENGTH ? c : ''
}

function setUrlCode(code: string | null) {
  const url = new URL(location.href)
  if (code) url.searchParams.set('pokoj', code)
  else url.searchParams.delete('pokoj')
  history.replaceState(null, '', url)
}

function initialMode(): Mode {
  try {
    const sess = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as { code: string; name: string } | null
    const code = urlCode()
    if (sess && (!code || code === sess.code)) return { kind: 'online', ...sess }
  } catch {
    /* brak sesji */
  }
  return { kind: 'home' }
}

export default function App() {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [ui, setUi] = useState(loadUi)

  useEffect(() => {
    localStorage.setItem(UI_KEY, JSON.stringify(ui))
    setSoundEnabled(ui.sound)
    setMusic(ui.music, ui.musicVol)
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

  const home = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY)
    setUrlCode(null)
    setMode({ kind: 'home' })
  }, [])

  if (mode.kind === 'local') return <LocalGame ui={ui} setUi={setUi} onQuit={home} />
  if (mode.kind === 'online') return <OnlineGame key={mode.code} code={mode.code} name={mode.name} ui={ui} setUi={setUi} onQuit={home} />
  return (
    <Home
      ui={ui}
      setUi={setUi}
      initialCode={urlCode()}
      onLocal={() => {
        sfx.click()
        setMode({ kind: 'local' })
      }}
      onOnline={(code, name) => {
        sfx.click()
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, name }))
        setUrlCode(code)
        setMode({ kind: 'online', code, name })
      }}
    />
  )
}

interface ScreenProps {
  ui: UiPrefs
  setUi: (f: (u: UiPrefs) => UiPrefs) => void
  onQuit: () => void
}

function LocalGame({ ui, setUi, onQuit }: ScreenProps) {
  const [s, dispatch] = useReducer(reducer, undefined, loadState)
  useEffect(() => saveState(s), [s])
  const c: Ctrl = { s, act: dispatch, net: null }
  const start = () => {
    const a = createStartAction(s)
    if (a) {
      sfx.click()
      dispatch(a)
    }
  }
  return <Game c={c} ui={ui} setUi={setUi} onStart={start} onQuit={onQuit} />
}

function OnlineGame({ code, name, ui, setUi, onQuit }: ScreenProps & { code: string; name: string }) {
  const { view, status, error, act, clearError } = useRoom(code, name)

  useEffect(() => {
    if (error && !error.fatal) {
      sfx.error()
      const t = setTimeout(clearError, 3500)
      return () => clearTimeout(t)
    }
  }, [error, clearError])

  const online = useMemo(() => new Set(view?.online ?? []), [view?.online])

  if (error?.fatal) {
    return (
      <div className="app">
        <Topbar ui={ui} setUi={setUi} onLogo={onQuit} />
        <main className="center-screen">
          <Plate tone="blood">
            <h2 className="h2">Nie udało się dołączyć</h2>
            <p>{error.message}</p>
            <button className="btn" onClick={onQuit}>
              Wróć do menu
            </button>
          </Plate>
        </main>
      </div>
    )
  }

  if (!view?.you) {
    return (
      <div className="app">
        <Topbar ui={ui} setUi={setUi} onLogo={onQuit} />
        <main className="center-screen">
          <Plate>
            <h2 className="h2">Rozpalamy ognisko…</h2>
            <p className="muted">
              {status === 'reconnecting' ? 'Nie mogę połączyć się z serwerem, próbuję ponownie…' : `Łączenie z pokojem ${code}…`}
            </p>
            <button className="btn ghost small" onClick={onQuit}>
              Anuluj
            </button>
          </Plate>
        </main>
      </div>
    )
  }

  const c: Ctrl = {
    s: view.state,
    act,
    net: { me: view.you, hostId: view.hostId, online, code: view.code || code, status },
  }

  return (
    <>
      <Game c={c} ui={ui} setUi={setUi} onStart={() => act({ type: 'start' } as Action)} onQuit={onQuit} />
      {error && !error.fatal && <div className="toast">{error.message}</div>}
      {status !== 'open' && <div className="toast warn">Utracono połączenie — łączę ponownie…</div>}
    </>
  )
}

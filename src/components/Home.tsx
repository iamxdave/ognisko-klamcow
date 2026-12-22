import { PixelTitle, T } from './Pixel'
import { useEffect, useState } from 'react'
import { Stage, useUiScale, useWide } from '../scene/Stage'
import { CODE_LENGTH, cleanName, normalizeCode, randomRoomCode } from '../net/protocol'
import { SERVER_URL } from '../net/useRoom'
import { Plate } from './ui'
import { SIDE_RESERVE, Topbar, type UiPrefs } from './Game'
import { L } from '../i18n'
import { setMusicMood } from '../audio/sfx'

const NAME_KEY = 'ognisko-klamcow:name'
const DECOR = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, name: '', color: [0, 4, 7, 1, 8, 11][i] }))

export function Home({
  ui,
  setUi,
  initialCode,
  onLocal,
  onOnline,
}: {
  ui: UiPrefs
  setUi: (f: (u: UiPrefs) => UiPrefs) => void
  initialCode: string
  onLocal: () => void
  onOnline: (code: string, name: string) => void
}) {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '')
  const [code, setCode] = useState(initialCode)
  const [err, setErr] = useState('')
  // „Pozytywka w ciemności” gra na ekranie startowym i w całej grze; przy głosowaniu Game.tsx włącza „Napięcie”
  useEffect(() => setMusicMood('calm'), [])
  const available = !!SERVER_URL
  const wide = useWide()
  const uiScale = useUiScale()

  const go = (roomCode: string) => {
    const n = cleanName(name)
    if (!n) {
      setErr(L('Najpierw wpisz swoje imię.', 'Enter your name first.'))
      return
    }
    localStorage.setItem(NAME_KEY, n)
    onOnline(roomCode, n)
  }

  const intro = (
    <div className="intro">
      <p>
        <b>{L('Jedna osoba przy ognisku nie zna hasła.', 'One person at the campfire doesn’t know the secret word.')}</b>{' '}
        {L(
          'Reszta je zna. Po kolei dajecie podpowiedzi, a na końcu głosujecie, kto kłamie. Impostor w każdej chwili może spróbować odgadnąć hasło. 3–12 graczy.',
          'Everyone else does. Take turns giving clues, then vote on who is lying. The impostor can try to guess the word at any moment. 3–12 players.',
        )}
      </p>
    </div>
  )
  const plates = (
    <>
      <Plate tone="lamp">
        <h2 className="h2">{L('Graj online', 'Play online')}</h2>
        <p className="small muted">{L('Siedźcie razem przy ognisku i grajcie wspólnie na odległość.', 'Sit around the same fire and play together from anywhere.')}</p>
        {available ? (
          <>
            <label className="field">
              <span>{L('Twoje imię', 'Your name')}</span>
              <input
                className="input"
                value={name}
                maxLength={16}
                placeholder={L('np. Dawid', 'e.g. Alex')}
                onChange={(e) => {
                  setName(e.target.value)
                  setErr('')
                }}
                autoFocus={!!initialCode}
              />
            </label>
            {!initialCode && (
              <button className="btn big wide" onClick={() => go(randomRoomCode())}>
                <T>{L('Stwórz pokój ▶', 'Create room ▶')}</T>
              </button>
            )}
            <div className="field">
              <span>{initialCode ? L('Dołączasz do pokoju', 'You are joining room') : L('albo dołącz kodem', 'or join with a code')}</span>
              <div className="row">
                <input
                  className="input grow code-input"
                  value={code}
                  placeholder={L('KOD', 'CODE')}
                  maxLength={CODE_LENGTH}
                  onChange={(e) => setCode(normalizeCode(e.target.value))}
                  onKeyDown={(e) => e.key === 'Enter' && code.length === CODE_LENGTH && go(code)}
                />
                <button className={`btn${initialCode ? ' big' : ' ghost'}`} disabled={code.length !== CODE_LENGTH} onClick={() => go(code)}>
                  {L('Dołącz', 'Join')}
                </button>
              </div>
            </div>
            {err && <p className="err">{err}</p>}
          </>
        ) : (
          <p className="err small">{L('Serwer gry online nie jest jeszcze skonfigurowany.', 'The online game server is not configured yet.')}</p>
        )}
      </Plate>
      <Plate>
        <h2 className="h2">{L('Jedno urządzenie', 'One device')}</h2>
        <p className="small muted">
          {L('Podajecie sobie telefon lub laptopa. Bez internetu i bez zakładania pokoju.', 'Pass a phone or laptop around. No internet, no room needed.')}
        </p>
        <button className="btn ghost wide" onClick={onLocal}>
          {L('Graj na jednym urządzeniu', 'Play on one device')}
        </button>
      </Plate>
    </>
  )
  const stage = (
    <Stage
      players={DECOR}
      turnId={null}
      impostorId={null}
      mode="idle"
      instant={false}
      crt={ui.crt}
      hideTags
      wide={wide ? { reserve: Math.round(SIDE_RESERVE * uiScale) } : undefined}
    />
  )

  if (wide)
    return (
      <div className="app wide home" style={{ '--ui': uiScale } as React.CSSProperties}>
        <div className="xbg">{stage}</div>
        <Topbar ui={ui} setUi={setUi} noLogo />
        <div className="home-title">
          <h1 className="title-px">
            <PixelTitle label={L('Ognisko Kłamców', 'Liars’ Campfire')} lines={[{ t: L('OGNISKO', 'LIARS’'), s: 30 }, { t: L('KŁAMCÓW', 'CAMPFIRE'), s: 40 }]} />
          </h1>
          <p className="tagline">{L('Jedna osoba przy ognisku nie zna hasła. Dajcie podpowiedzi i zgadnijcie, kto kłamie.', 'One person at the fire doesn’t know the word. Give clues and work out who is lying.')}</p>
        </div>
        <aside className="side">
          <div className="side-stack">{plates}</div>
        </aside>
      </div>
    )

  return (
    <div className="app">
      <Topbar ui={ui} setUi={setUi} />
      <main className="main">
        <section className="stage-col">
          {stage}
          {intro}
        </section>
        <aside className="side">
          <div className="side-stack">{plates}</div>
        </aside>
      </main>
    </div>
  )
}

import { useState } from 'react'
import { Stage } from '../scene/Stage'
import { CODE_LENGTH, cleanName, normalizeCode, randomRoomCode } from '../net/protocol'
import { SERVER_URL } from '../net/useRoom'
import { Plate } from './ui'
import { Topbar, type UiPrefs } from './Game'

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
  const available = !!SERVER_URL

  const go = (roomCode: string) => {
    const n = cleanName(name)
    if (!n) {
      setErr('Najpierw wpisz swoje imię.')
      return
    }
    localStorage.setItem(NAME_KEY, n)
    onOnline(roomCode, n)
  }

  return (
    <div className="app">
      <Topbar ui={ui} setUi={setUi} />
      <main className="main">
        <section className="stage-col">
          <Stage players={DECOR} turnId={null} impostorId={null} mode="idle" instant={false} crt={ui.crt} hideTags />
          <div className="intro">
            <p>
              <b>Jedna osoba przy ognisku nie zna hasła.</b> Reszta je zna. Po kolei dajecie podpowiedzi, a na końcu głosujecie, kto kłamie.
              Impostor w każdej chwili może spróbować odgadnąć hasło. 3–12 graczy.
            </p>
          </div>
        </section>
        <aside className="side">
          <div className="side-stack">
            <Plate tone="lamp">
              <h2 className="h2">Graj online</h2>
              <p className="small muted">Każdy gra na swoim telefonie albo komputerze. Siedźcie razem przy ognisku albo grajcie na odległość przez czat.</p>
              {available ? (
                <>
                  <label className="field">
                    <span>Twoje imię</span>
                    <input
                      className="input"
                      value={name}
                      maxLength={16}
                      placeholder="np. Dawid"
                      onChange={(e) => {
                        setName(e.target.value)
                        setErr('')
                      }}
                      autoFocus={!!initialCode}
                    />
                  </label>
                  {!initialCode && (
                    <button className="btn big wide" onClick={() => go(randomRoomCode())}>
                      Stwórz pokój ▶
                    </button>
                  )}
                  <div className="field">
                    <span>{initialCode ? 'Dołączasz do pokoju' : 'albo dołącz kodem'}</span>
                    <div className="row">
                      <input
                        className="input grow code-input"
                        value={code}
                        placeholder="KOD"
                        maxLength={CODE_LENGTH}
                        onChange={(e) => setCode(normalizeCode(e.target.value))}
                        onKeyDown={(e) => e.key === 'Enter' && code.length === CODE_LENGTH && go(code)}
                      />
                      <button className={`btn${initialCode ? ' big' : ' ghost'}`} disabled={code.length !== CODE_LENGTH} onClick={() => go(code)}>
                        Dołącz
                      </button>
                    </div>
                  </div>
                  {err && <p className="err">{err}</p>}
                </>
              ) : (
                <p className="err small">Serwer gry online nie jest jeszcze skonfigurowany.</p>
              )}
            </Plate>
            <Plate>
              <h2 className="h2">Jedno urządzenie</h2>
              <p className="small muted">Podajecie sobie telefon lub laptopa. Bez internetu i bez zakładania pokoju.</p>
              <button className="btn ghost wide" onClick={onLocal}>
                Graj na jednym urządzeniu
              </button>
            </Plate>
          </div>
        </aside>
      </main>
    </div>
  )
}

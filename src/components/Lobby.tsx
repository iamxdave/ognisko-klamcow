import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/engine'
import type { HintMode, Player, Settings, VoteMode } from '../game/types'
import { ALL_CATEGORY_IDS, CATEGORIES, WORD_COUNT } from '../game/words'
import { COLORS } from '../scene/sprites'
import { sfx } from '../audio/sfx'
import { Avatar, Plate, Seg } from './ui'
import { isHost, isOnline, nameOf, type Ctrl } from './ctrl'

const SAMPLE_NAMES = ['Wilk', 'Sowa', 'Borsuk', 'Ryś', 'Kruk', 'Jeleń', 'Lisica', 'Dzik', 'Puchacz', 'Kuna', 'Żbik', 'Łoś']

export function inviteLink(code: string) {
  return `${location.origin}${location.pathname}?pokoj=${code}`
}

function Invite({ code }: { code: string }) {
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const link = inviteLink(code)
  useEffect(() => {
    QRCode.toDataURL(link, { margin: 1, scale: 4, color: { dark: '#0c1210', light: '#f0e7d4' } }).then(setQr, () => setQr(''))
  }, [link])
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Ognisko Kłamców', text: `Dołącz do ogniska! Kod: ${code}`, url: link })
      else {
        await navigator.clipboard.writeText(link)
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
      }
    } catch {
      /* anulowano */
    }
  }
  return (
    <Plate tone="lamp">
      <div className="invite">
        <div>
          <div className="muted small">Kod pokoju</div>
          <div className="room-code">{code}</div>
          <p className="small">Znajomi wchodzą na stronę i wpisują kod albo skanują kod QR.</p>
          <button className="btn small" onClick={share}>
            {copied ? 'Skopiowano ✓' : 'Udostępnij link'}
          </button>
        </div>
        {qr && <img className="qr" src={qr} alt={`Kod QR do pokoju ${code}`} />}
      </div>
    </Plate>
  )
}

function NameEdit({ p, c }: { p: Player; c: Ctrl }) {
  const [v, setV] = useState(p.name)
  useEffect(() => setV(p.name), [p.name])
  const commit = () => {
    if (v.trim() && v !== p.name) c.act({ type: 'renamePlayer', id: p.id, name: v })
    else setV(p.name)
  }
  return (
    <input
      className="pname"
      value={v}
      maxLength={16}
      onChange={(e) => (c.net ? setV(e.target.value) : c.act({ type: 'renamePlayer', id: p.id, name: e.target.value }))}
      onBlur={c.net ? commit : undefined}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      aria-label="Imię"
    />
  )
}

export function Lobby({ c, onStart }: { c: Ctrl; onStart: () => void }) {
  const { s, act, net } = c
  const [name, setName] = useState('')
  const host = isHost(c)
  const full = s.players.length >= MAX_PLAYERS
  const canStart = s.players.length >= MIN_PLAYERS
  const offline = s.players.filter((p) => !isOnline(c, p.id))

  const add = (raw: string) => {
    const n = raw.trim().slice(0, 16)
    if (!n || full) return
    if (s.players.some((p) => p.name.toLowerCase() === n.toLowerCase())) {
      sfx.error()
      return
    }
    const used = new Set(s.players.map((p) => p.color))
    act({ type: 'addPlayer', id: crypto.randomUUID(), name: n, color: Math.max(0, COLORS.findIndex((_, i) => !used.has(i))) })
    sfx.click()
    setName('')
  }

  const addSamples = () => {
    const taken = new Set(s.players.map((p) => p.name))
    const used = new Set(s.players.map((p) => p.color))
    let count = s.players.length
    for (const n of SAMPLE_NAMES) {
      if (count >= MIN_PLAYERS + 2 || count >= MAX_PLAYERS) break
      if (taken.has(n)) continue
      const color = COLORS.findIndex((_, i) => !used.has(i))
      used.add(color)
      act({ type: 'addPlayer', id: crypto.randomUUID(), name: n, color })
      count++
    }
  }

  const st = s.settings
  const set = (patch: Partial<Settings>) => act({ type: 'settings', patch })
  const toggleCat = (id: string) => {
    const has = st.categories.includes(id)
    const next = has ? st.categories.filter((x) => x !== id) : [...st.categories, id]
    if (next.length) set({ categories: next })
  }

  return (
    <div className="side-stack">
      {net && <Invite code={net.code} />}

      <Plate>
        <h2 className="h2">
          Gracze <span className="muted">{s.players.length}/{MAX_PLAYERS}</span>
        </h2>
        {!net && (
          <div className="row">
            <input
              className="input grow"
              placeholder={full ? 'Komplet przy ognisku' : 'Imię gracza…'}
              value={name}
              maxLength={16}
              disabled={full}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && add(name)}
            />
            <button className="btn" disabled={full || !name.trim()} onClick={() => add(name)}>
              Dodaj
            </button>
          </div>
        )}
        <ul className="plist">
          {s.players.map((p, i) => {
            const mine = !net || p.id === net.me
            return (
              <li key={p.id} className={isOnline(c, p.id) ? '' : 'offline'}>
                {net && <span className={`dot${isOnline(c, p.id) ? ' on' : ''}`} title={isOnline(c, p.id) ? 'online' : 'offline'} />}
                <Avatar color={p.color} size={20} />
                {mine ? <NameEdit p={p} c={c} /> : <span className="pname">{p.name}</span>}
                {net && p.id === net.hostId && <span className="tagmini lamp-bg">gospodarz</span>}
                {net && p.id === net.me && <span className="tagmini">Ty</span>}
                <span className="score" title="Punkty">
                  {p.score} pkt
                </span>
                {host && (
                  <>
                    <button className="icon" disabled={i === 0} onClick={() => act({ type: 'movePlayer', id: p.id, dir: -1 })} aria-label="W górę">
                      ▲
                    </button>
                    <button
                      className="icon"
                      disabled={i === s.players.length - 1}
                      onClick={() => act({ type: 'movePlayer', id: p.id, dir: 1 })}
                      aria-label="W dół"
                    >
                      ▼
                    </button>
                    {(!net || p.id !== net.me) && (
                      <button className="icon danger" onClick={() => act({ type: 'removePlayer', id: p.id })} aria-label="Usuń">
                        ✕
                      </button>
                    )}
                  </>
                )}
              </li>
            )
          })}
        </ul>
        {!net && s.players.length === 0 && (
          <p className="muted small">Dodajcie się w kolejności, w jakiej siedzicie — tak samo staniecie przy ognisku.</p>
        )}
        {net && s.players.length < MIN_PLAYERS && <p className="muted small">Czekamy na graczy… potrzeba co najmniej {MIN_PLAYERS}.</p>}
        {net && host && offline.length > 0 && (
          <p className="muted small">Gracze bez połączenia: {offline.map((p) => p.name).join(', ')}. Możesz ich usunąć (✕).</p>
        )}
        <div className="row wrap">
          {!net && s.players.length < MIN_PLAYERS + 2 && (
            <button className="btn ghost small" onClick={addSamples}>
              + przykładowi gracze
            </button>
          )}
          {host && s.players.some((p) => p.score) && (
            <button className="btn ghost small" onClick={() => act({ type: 'resetScores' })}>
              Zeruj punkty
            </button>
          )}
        </div>
      </Plate>

      <Plate>
        <h2 className="h2">Zasady stołu {!host && <span className="muted small">— ustawia {nameOf(c, net?.hostId)}</span>}</h2>
        <fieldset className="plain" disabled={!host}>
          <label className="field">
            <span>Rundy podpowiedzi</span>
            <Seg<number> value={st.rounds} options={[1, 2, 3, 4].map((n) => ({ value: n, label: String(n) }))} onChange={(rounds) => set({ rounds })} />
          </label>
          <label className="field">
            <span>Podpowiedź dla impostora</span>
            <Seg<HintMode>
              value={st.hintMode}
              options={[
                { value: 'none', label: 'Brak' },
                { value: 'category', label: 'Kategoria' },
                { value: 'word', label: '+ skojarzenie' },
              ]}
              onChange={(hintMode) => set({ hintMode })}
            />
          </label>
          <label className="field">
            <span>Głosowanie</span>
            <Seg<VoteMode>
              value={st.voteMode}
              options={[
                { value: 'secret', label: net ? 'Każdy głosuje' : 'Tajne (po kolei)' },
                { value: 'open', label: net ? 'Gospodarz wskazuje' : 'Wspólne' },
              ]}
              onChange={(voteMode) => set({ voteMode })}
            />
          </label>
          <label className="check">
            <input type="checkbox" checked={st.lastChance} onChange={(e) => set({ lastChance: e.target.checked })} />
            <span>Ostatnia szansa: złapany impostor może jeszcze zgadnąć hasło</span>
          </label>
          <div className="field">
            <span>
              Kategorie <span className="muted">({WORD_COUNT} haseł)</span>
            </span>
            <div className="chips">
              {CATEGORIES.map((cat) => (
                <button key={cat.id} type="button" className={`chip${st.categories.includes(cat.id) ? ' on' : ''}`} onClick={() => toggleCat(cat.id)}>
                  {cat.name}
                </button>
              ))}
              <button type="button" className="chip all" onClick={() => set({ categories: ALL_CATEGORY_IDS })}>
                wszystkie
              </button>
            </div>
          </div>
        </fieldset>
      </Plate>

      {host ? (
        <button className="btn big" disabled={!canStart} onClick={onStart}>
          {canStart ? 'Rozpal ognisko ▶' : `Potrzeba min. ${MIN_PLAYERS} graczy`}
        </button>
      ) : (
        <Plate>
          <p className="center">Czekamy, aż {nameOf(c, net?.hostId)} rozpali ognisko…</p>
        </Plate>
      )}
    </div>
  )
}

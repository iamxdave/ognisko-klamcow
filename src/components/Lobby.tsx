import { useState, type Dispatch } from 'react'
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/engine'
import type { Action, GameState, HintMode, VoteMode } from '../game/types'
import { ALL_CATEGORY_IDS, CATEGORIES, WORD_COUNT } from '../game/words'
import { COLORS } from '../scene/sprites'
import { sfx } from '../audio/sfx'
import { Avatar, Plate, Seg } from './ui'

const SAMPLE_NAMES = ['Wilk', 'Sowa', 'Borsuk', 'Ryś', 'Kruk', 'Jeleń', 'Lisica', 'Dzik', 'Puchacz', 'Kuna', 'Żbik', 'Łoś']

export function Lobby({ s, dispatch, onStart }: { s: GameState; dispatch: Dispatch<Action>; onStart: () => void }) {
  const [name, setName] = useState('')
  const full = s.players.length >= MAX_PLAYERS
  const canStart = s.players.length >= MIN_PLAYERS

  const freeColor = () => {
    const used = new Set(s.players.map((p) => p.color))
    return COLORS.findIndex((_, i) => !used.has(i))
  }

  const add = (raw: string) => {
    const n = raw.trim().slice(0, 16)
    if (!n || full) return
    if (s.players.some((p) => p.name.toLowerCase() === n.toLowerCase())) {
      sfx.error()
      return
    }
    dispatch({ type: 'addPlayer', id: crypto.randomUUID(), name: n, color: Math.max(0, freeColor()) })
    sfx.click()
    setName('')
  }

  const addSamples = () => {
    const taken = new Set(s.players.map((p) => p.name))
    const used = new Set(s.players.map((p) => p.color))
    let count = s.players.length
    for (const n of SAMPLE_NAMES) {
      if (count >= Math.max(MIN_PLAYERS + 2, s.players.length) || count >= MAX_PLAYERS) break
      if (taken.has(n)) continue
      const color = COLORS.findIndex((_, i) => !used.has(i))
      used.add(color)
      dispatch({ type: 'addPlayer', id: crypto.randomUUID(), name: n, color })
      count++
    }
  }

  const st = s.settings
  const set = (patch: Partial<typeof st>) => dispatch({ type: 'settings', patch })
  const toggleCat = (id: string) => {
    const has = st.categories.includes(id)
    const next = has ? st.categories.filter((c) => c !== id) : [...st.categories, id]
    if (next.length) set({ categories: next })
  }

  return (
    <div className="side-stack">
      <Plate>
        <h2 className="h2">
          Gracze <span className="muted">{s.players.length}/{MAX_PLAYERS}</span>
        </h2>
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
        <ul className="plist">
          {s.players.map((p, i) => (
            <li key={p.id}>
              <Avatar color={p.color} size={20} />
              <input
                className="pname"
                value={p.name}
                maxLength={16}
                onChange={(e) => dispatch({ type: 'renamePlayer', id: p.id, name: e.target.value })}
                aria-label="Imię"
              />
              <span className="score" title="Punkty">
                {p.score} pkt
              </span>
              <button className="icon" disabled={i === 0} onClick={() => dispatch({ type: 'movePlayer', id: p.id, dir: -1 })} aria-label="W górę">
                ▲
              </button>
              <button
                className="icon"
                disabled={i === s.players.length - 1}
                onClick={() => dispatch({ type: 'movePlayer', id: p.id, dir: 1 })}
                aria-label="W dół"
              >
                ▼
              </button>
              <button className="icon danger" onClick={() => dispatch({ type: 'removePlayer', id: p.id })} aria-label="Usuń">
                ✕
              </button>
            </li>
          ))}
        </ul>
        {s.players.length === 0 && <p className="muted small">Dodajcie się w kolejności, w jakiej siedzicie — tak samo staniecie przy ognisku.</p>}
        <div className="row wrap">
          {s.players.length < MIN_PLAYERS + 2 && (
            <button className="btn ghost small" onClick={addSamples}>
              + przykładowi gracze
            </button>
          )}
          {s.players.some((p) => p.score) && (
            <button className="btn ghost small" onClick={() => dispatch({ type: 'resetScores' })}>
              Zeruj punkty
            </button>
          )}
        </div>
      </Plate>

      <Plate>
        <h2 className="h2">Zasady stołu</h2>
        <label className="field">
          <span>Rundy podpowiedzi</span>
          <Seg<number>
            value={st.rounds}
            options={[1, 2, 3, 4].map((n) => ({ value: n, label: String(n) }))}
            onChange={(rounds) => set({ rounds })}
          />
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
              { value: 'secret', label: 'Tajne (po kolei)' },
              { value: 'open', label: 'Wspólne' },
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
            {CATEGORIES.map((c) => (
              <button key={c.id} className={`chip${st.categories.includes(c.id) ? ' on' : ''}`} onClick={() => toggleCat(c.id)}>
                {c.name}
              </button>
            ))}
            <button className="chip all" onClick={() => set({ categories: ALL_CATEGORY_IDS })}>
              wszystkie
            </button>
          </div>
        </div>
      </Plate>

      <button className="btn big" disabled={!canStart} onClick={onStart}>
        {canStart ? 'Rozpal ognisko ▶' : `Potrzeba min. ${MIN_PLAYERS} graczy`}
      </button>
    </div>
  )
}

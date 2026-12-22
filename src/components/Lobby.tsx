import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/engine'
import type { HintMode, Player, Settings, VoteMode } from '../game/types'
import { ALL_CATEGORY_IDS, CUSTOM_ID, MAX_CUSTOM_WORDS, categoriesFor, customCategoryName, parseCustomWords, wordCount } from '../game/words'
import { L, getLang, type Lang } from '../i18n'
import { freeColor } from '../game/look'
import { sfx } from '../audio/sfx'
import { Avatar, Plate, Seg } from './ui'
import { Icon, T } from './Pixel'
import { isHost, isOnline, nameOf, type Ctrl } from './ctrl'

const SAMPLE_NAMES_PL = ['Wilk', 'Sowa', 'Borsuk', 'Ryś', 'Kruk', 'Jeleń', 'Lisica', 'Dzik', 'Puchacz', 'Kuna', 'Żbik', 'Łoś']
const SAMPLE_NAMES_EN = ['Wolf', 'Owl', 'Badger', 'Lynx', 'Raven', 'Deer', 'Fox', 'Boar', 'Hawk', 'Marten', 'Wildcat', 'Moose']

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
      if (navigator.share)
        await navigator.share({
          title: L('Ognisko Kłamców', 'Liars’ Campfire'),
          text: L(`Dołącz do ogniska! Kod: ${code}`, `Join the campfire! Code: ${code}`),
          url: link,
        })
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
          <div className="muted small">{L('Kod pokoju', 'Room code')}</div>
          <div className="room-code">{code}</div>
          <p className="small">{L('Znajomi wchodzą na stronę i wpisują kod albo skanują kod QR.', 'Friends open the page and type the code or scan the QR code.')}</p>
          <button className="btn small" onClick={share}>
            {copied ? L('Skopiowano ✓', 'Copied ✓') : L('Udostępnij link', 'Share link')}
          </button>
        </div>
        {qr && <img className="qr" src={qr} alt={L(`Kod QR do pokoju ${code}`, `QR code for room ${code}`)} />}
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
      aria-label={L('Imię', 'Name')}
    />
  )
}

export function Lobby({ c, onStart, onLook }: { c: Ctrl; onStart: () => void; onLook: (id: string) => void }) {
  const { s, act, net } = c
  const [name, setName] = useState('')
  // online zmieniasz siebie, na jednym urządzeniu każdego (w edytorze można przełączać graczy)
  const lookFirst = net ? s.players.find((p) => p.id === net.me) : s.players[0]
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
    act({ type: 'addPlayer', id: crypto.randomUUID(), name: n, color: freeColor(s.players) })
    sfx.click()
    setName('')
  }

  const addSamples = () => {
    const taken = new Set(s.players.map((p) => p.name))
    const all = s.players.map((p) => ({ color: p.color }))
    for (const n of getLang() === 'en' ? SAMPLE_NAMES_EN : SAMPLE_NAMES_PL) {
      if (all.length >= MIN_PLAYERS + 2 || all.length >= MAX_PLAYERS) break
      if (taken.has(n)) continue
      const color = freeColor(all)
      all.push({ color })
      act({ type: 'addPlayer', id: crypto.randomUUID(), name: n, color })
    }
  }

  const st = s.settings
  const set = (patch: Partial<Settings>) => act({ type: 'settings', patch })
  const lang: Lang = st.lang ?? 'pl'
  const cats = categoriesFor(lang)
  const custom = st.customWords ?? []
  const picked = cats.filter((x) => st.categories.includes(x.id)).length
  // same własne hasła: liczymy tylko je
  const words = (picked || !st.categories.includes(CUSTOM_ID) ? wordCount(lang, st.categories) : 0) + (st.categories.includes(CUSTOM_ID) ? custom.length : 0)
  const toggleCat = (id: string) => {
    const has = st.categories.includes(id)
    const next = has ? st.categories.filter((x) => x !== id) : [...st.categories, id]
    // pusty wybór = losowanie ze wszystkich
    set({ categories: next })
  }

  return (
    <>
      <div className="side-stack side-scroll">
        {net && <Invite code={net.code} />}

        <Plate>
          <h2 className="h2">
            {L('Gracze', 'Players')} <span className="muted">{s.players.length}/{MAX_PLAYERS}</span>
          </h2>
          {!net && (
            <div className="row">
              <input
                className="input grow"
                placeholder={full ? L('Komplet przy ognisku', 'The campfire is full') : L('Imię gracza…', 'Player name…')}
                value={name}
                maxLength={16}
                disabled={full}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && add(name)}
              />
              <button className="btn" disabled={full || !name.trim()} onClick={() => add(name)}>
                {L('Dodaj', 'Add')}
              </button>
            </div>
          )}
          {lookFirst && (
            <button className="look-cta" onClick={() => onLook(lookFirst.id)}>
              <Avatar skin={lookFirst} size={28} />
              <span>
                <b>{net ? L('Zmień swój wygląd', 'Change your look') : L('Zmień wygląd postaci', 'Change characters’ looks')}</b>
                <small>{L('kolor, czapka, przedmiot, oczy', 'colour, hat, item, eyes')}</small>
              </span>
              <Icon n="brush" s={3} />
            </button>
          )}
          <ul className="plist">
            {s.players.map((p, i) => {
              const mine = !net || p.id === net.me
              return (
                <li key={p.id} className={isOnline(c, p.id) ? '' : 'offline'}>
                  {net && <span className={`dot${isOnline(c, p.id) ? ' on' : ''}`} title={isOnline(c, p.id) ? 'online' : 'offline'} />}
                  <button className="ava-btn" disabled={!mine} onClick={() => onLook(p.id)} aria-label={L(`Zmień wygląd: ${p.name}`, `Change look: ${p.name}`)}>
                    <Avatar skin={p} size={24} />
                    <Icon n="brush" s={2} />
                  </button>
                  <div className="pwho">
                    {mine ? <NameEdit p={p} c={c} /> : <span className="pname">{p.name}</span>}
                    {net && (p.id === net.hostId || p.id === net.me) && (
                      <div className="ptags">
                        {p.id === net.hostId && <span className="tagmini lamp-bg">{L('gospodarz', 'host')}</span>}
                        {p.id === net.me && <span className="tagmini">{L('Ty', 'You')}</span>}
                      </div>
                    )}
                  </div>
                  <span className="score" title={L('Punkty', 'Points')}>
                    {p.score} {L('pkt', 'pts')}
                  </span>
                  {host && (
                    <>
                      <button className="icon" disabled={i === 0} onClick={() => act({ type: 'movePlayer', id: p.id, dir: -1 })} aria-label={L('W górę', 'Up')}>
                        <T>▲</T>
                      </button>
                      <button
                        className="icon"
                        disabled={i === s.players.length - 1}
                        onClick={() => act({ type: 'movePlayer', id: p.id, dir: 1 })}
                        aria-label={L('W dół', 'Down')}
                      >
                        <T>▼</T>
                      </button>
                      {(!net || p.id !== net.me) && (
                        <button className="icon danger" onClick={() => act({ type: 'removePlayer', id: p.id })} aria-label={L('Usuń', 'Remove')}>
                          <T>✕</T>
                        </button>
                      )}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
          {!net && s.players.length === 0 && (
            <p className="muted small">
              {L(
                'Dodajcie się w kolejności, w jakiej siedzicie — tak samo staniecie przy ognisku.',
                'Add yourselves in the order you are sitting — that is how you will stand around the fire.',
              )}
            </p>
          )}
          {net && s.players.length < MIN_PLAYERS && (
            <p className="muted small">{L(`Czekamy na graczy… potrzeba co najmniej ${MIN_PLAYERS}.`, `Waiting for players… at least ${MIN_PLAYERS} needed.`)}</p>
          )}
          {net && host && offline.length > 0 && (
            <p className="muted small">
              {L('Gracze bez połączenia', 'Disconnected players')}: {offline.map((p) => p.name).join(', ')}.{' '}
              {L('Możesz ich usunąć (✕).', 'You can remove them (✕).')}
            </p>
          )}
          <div className="row wrap">
            {!net && s.players.length < MIN_PLAYERS + 2 && (
              <button className="btn ghost small" onClick={addSamples}>
                {L('+ przykładowi gracze', '+ sample players')}
              </button>
            )}
            {host && s.players.some((p) => p.score) && (
              <button className="btn ghost small" onClick={() => act({ type: 'resetScores' })}>
                {L('Zeruj punkty', 'Reset points')}
              </button>
            )}
          </div>
        </Plate>

        <Plate>
          <h2 className="h2">
            {L('Zasady stołu', 'Table rules')} {!host && <span className="muted small">— {L('ustawia', 'set by')} {nameOf(c, net?.hostId)}</span>}
          </h2>
          <fieldset className="plain" disabled={!host}>
            <label className="field">
              <span>{L('Język haseł', 'Word language')}</span>
              <Seg<Lang>
                value={lang}
                options={[
                  { value: 'pl', label: 'Polski' },
                  { value: 'en', label: 'English' },
                ]}
                onChange={(l) => set({ lang: l })}
              />
            </label>
            <label className="field">
              <span>{L('Rundy podpowiedzi', 'Clue rounds')}</span>
              <Seg<number> value={st.rounds} options={[1, 2, 3, 4].map((n) => ({ value: n, label: String(n) }))} onChange={(rounds) => set({ rounds })} />
            </label>
            <label className="field">
              <span>{L('Podpowiedź dla impostora', 'Hint for the impostor')}</span>
              <Seg<HintMode>
                value={st.hintMode}
                options={[
                  { value: 'none', label: L('Brak', 'None') },
                  { value: 'category', label: L('Kategoria', 'Category') },
                  { value: 'word', label: L('+ skojarzenie', '+ association') },
                ]}
                onChange={(hintMode) => set({ hintMode })}
              />
            </label>
            {/* online każdy głosuje sam, więc nie ma czego wybierać */}
            {!net && (
              <label className="field">
                <span>{L('Głosowanie', 'Voting')}</span>
                <Seg<VoteMode>
                  value={st.voteMode}
                  options={[
                    { value: 'secret', label: L('Tajne (po kolei)', 'Secret (in turns)') },
                    { value: 'open', label: L('Wspólne', 'Together') },
                  ]}
                  onChange={(voteMode) => set({ voteMode })}
                />
              </label>
            )}
            <label className="check">
              <input type="checkbox" checked={st.lastChance} onChange={(e) => set({ lastChance: e.target.checked })} />
              <span>{L('Ostatnia szansa: złapany impostor może jeszcze zgadnąć hasło', 'Last chance: a caught impostor can still guess the word')}</span>
            </label>
            <div className="field">
              <span>
                {L('Kategorie', 'Categories')} <span className="muted">({picked ? L(`wybrane ${picked} z ${cats.length}, haseł: ${words}`, `${picked} of ${cats.length} picked, ${words} words`) : L(`wszystkie, haseł: ${words}`, `all, ${words} words`)})</span>
              </span>
              <div className="chips">
                {cats.map((cat) => (
                  <button key={cat.id} type="button" className={`chip${st.categories.includes(cat.id) ? ' on' : ''}`} onClick={() => toggleCat(cat.id)}>
                    {cat.name}
                  </button>
                ))}
                {custom.length > 0 && (
                  <button
                    type="button"
                    className={`chip${st.categories.includes(CUSTOM_ID) ? ' on' : ''}`}
                    onClick={() => toggleCat(CUSTOM_ID)}
                  >
                    {customCategoryName(lang)} ({custom.length})
                  </button>
                )}
                <button
                  type="button"
                  className="chip all"
                  onClick={() => set({ categories: custom.length ? [...ALL_CATEGORY_IDS, CUSTOM_ID] : ALL_CATEGORY_IDS })}
                >
                  {L('wszystkie', 'all')}
                </button>
                <button type="button" className="chip all" disabled={!st.categories.length} onClick={() => set({ categories: [] })}>
                  {L('odznacz', 'clear')}
                </button>
              </div>
            </div>
            <CustomWords
              host={host}
              words={custom}
              onSave={(words) =>
                set({
                  customWords: words,
                  // po wklejeniu gramy tylko własnymi; inne kategorie można dołączyć kliknięciem
                  categories: words.length ? [CUSTOM_ID] : st.categories.filter((x) => x !== CUSTOM_ID).length ? st.categories.filter((x) => x !== CUSTOM_ID) : ALL_CATEGORY_IDS,
                })
              }
            />
          </fieldset>
        </Plate>
      </div>

      {/* start zawsze na wierzchu: ustawienia przewijają się nad nim, nie trzeba zjeżdżać na dół */}
      <div className="side-foot">
        {host ? (
          <button className="btn big" disabled={!canStart} onClick={onStart}>
            {canStart ? <T>{L('Rozpal ognisko ▶', 'Light the fire ▶')}</T> : L(`Potrzeba min. ${MIN_PLAYERS} graczy`, `At least ${MIN_PLAYERS} players needed`)}
          </button>
        ) : (
          <Plate>
            <p className="center">{L(`Czekamy, aż ${nameOf(c, net?.hostId)} rozpali ognisko…`, `Waiting for ${nameOf(c, net?.hostId)} to light the fire…`)}</p>
          </Plate>
        )}
      </div>
    </>
  )
}

/** Własna lista haseł: wklejone po przecinku (albo w liniach). Online widzi ją tylko gospodarz. */
function CustomWords({ host, words, onSave }: { host: boolean; words: string[]; onSave: (words: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const parsed = parseCustomWords(text)
  if (!host)
    return words.length ? (
      <p className="muted small">{L(`Gramy własnymi hasłami gospodarza (${words.length}).`, `Playing with the host’s custom words (${words.length}).`)}</p>
    ) : null
  if (!open)
    return (
      <div className="row wrap">
        <button
          type="button"
          className="btn ghost small"
          onClick={() => {
            setText(words.join(', '))
            setOpen(true)
          }}
        >
          {words.length ? L(`✎ Własne hasła (${words.length})`, `✎ Custom words (${words.length})`) : L('+ Własne hasła', '+ Custom words')}
        </button>
        {words.length > 0 && (
          <button type="button" className="btn ghost small" onClick={() => onSave([])}>
            {L('Usuń własne', 'Remove custom')}
          </button>
        )}
      </div>
    )
  return (
    <div className="field">
      <span>{L('Własne hasła — wklej, oddzielając przecinkami', 'Custom words — paste them separated by commas')}</span>
      <textarea
        className="input custom-words"
        rows={4}
        autoFocus
        value={text}
        placeholder={L('np. kot, pizza, Batman, wakacje w Grecji', 'e.g. cat, pizza, Batman, holiday in Greece')}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row wrap">
        <button
          type="button"
          className="btn small"
          disabled={parsed.length === 0}
          onClick={() => {
            onSave(parsed)
            setOpen(false)
          }}
        >
          {L(`Zapisz (${parsed.length})`, `Save (${parsed.length})`)}
        </button>
        <button type="button" className="btn ghost small" onClick={() => setOpen(false)}>
          {L('Anuluj', 'Cancel')}
        </button>
        <span className="muted small">{L(`maks. ${MAX_CUSTOM_WORDS}`, `max ${MAX_CUSTOM_WORDS}`)}</span>
      </div>
    </div>
  )
}

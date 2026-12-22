import { Icon, MonsterPic, T } from './Pixel'
import { useState } from 'react'
import type { GameState, Player } from '../game/types'
import { sfx } from '../audio/sfx'
import { Avatar, Modal } from './ui'
import { isHost, nameOf, type Ctrl } from './ctrl'
import { L } from '../i18n'

export function RoleCard({ s, player }: { s: GameState; player: Player }) {
  const card = s.card!
  if (player.id === s.impostorId) {
    return (
      <div className="role role-imp">
        <div className="role-emblem"><MonsterPic s={4} /></div>
        <div className="role-kicker">{L('Twoja rola', 'Your role')}</div>
        <div className="role-title blood">{L('Impostor', 'Impostor')}</div>
        <p>{L('Nie znasz hasła. Słuchaj podpowiedzi, wtop się w tłum i spróbuj je odgadnąć.', 'You don’t know the word. Listen to the clues, blend in and try to guess it.')}</p>
        {s.settings.hintMode !== 'none' && card.category && (
          <div className="role-hint">
            <div>
              {L('Kategoria', 'Category')}: <b>{card.category}</b>
            </div>
            {s.settings.hintMode === 'word' && card.hint && (
              <div>
                {L('Skojarzenie', 'Association')}: <b>{card.hint}</b>
              </div>
            )}
          </div>
        )}
        <p className="muted small">
          {L(
            'W każdej chwili możesz kliknąć „Zgaduję hasło” — bez limitu czasu, ale masz jedną próbę.',
            'You can click “I’ll guess the word” at any moment — no time limit, but you get one try.',
          )}
        </p>
      </div>
    )
  }
  return (
    <div className="role">
      <div className="role-emblem"><Icon n="flame" s={6} /></div>
      <div className="role-kicker">{L('Hasło', 'Secret word')}</div>
      <div className="role-word">{card.word}</div>
      <div className="role-cat">
        {card.category}
      </div>
      <p className="small">
        {L(
          'Dawaj podpowiedzi tak, żeby swoi Cię rozpoznali, ale impostor nie zgadł hasła.',
          'Give clues so your team recognises you, but the impostor can’t guess the word.',
        )}
      </p>
    </div>
  )
}

/** Tryb lokalny: urządzenie przechodzi z rąk do rąk. */
export function RevealModal({ c }: { c: Ctrl }) {
  const { s, act } = c
  const player = s.players[s.revealIndex]
  if (!player) return null
  const last = s.revealIndex === s.players.length - 1
  return (
    <Modal bare={s.revealOpen}>
      <div className="reveal">
        <div className="muted small">
          {L(`Karta ${s.revealIndex + 1} z ${s.players.length}`, `Card ${s.revealIndex + 1} of ${s.players.length}`)}
        </div>
        {!s.revealOpen ? (
          <>
            <Avatar skin={player} size={64} />
            <p>{L('Przekaż urządzenie graczowi', 'Pass the device to')}</p>
            <div className="reveal-name">{player.name}</div>
            <p className="muted small">{L('Upewnij się, że nikt inny nie patrzy na ekran.', 'Make sure nobody else is looking at the screen.')}</p>
            <button
              className="btn big"
              onClick={() => {
                // ten sam dźwięk dla wszystkich, żeby nie zdradzić impostora
                sfx.reveal()
                act({ type: 'revealOpen' })
              }}
            >
              {L('Pokaż moją rolę', 'Show my role')}
            </button>
          </>
        ) : (
          <>
            <RoleCard s={s} player={player} />
            <button
              className="btn big"
              onClick={() => {
                sfx.click()
                act({ type: 'revealNext' })
              }}
            >
              {last ? <T>{L('Zapamiętane — zaczynamy! ▶', 'Got it — let’s start! ▶')}</T> : L('Zapamiętane — ukryj i podaj dalej', 'Got it — hide and pass on')}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}

/** Tryb online: każdy ogląda swoją kartę u siebie. */
export function OnlineReveal({ c }: { c: Ctrl }) {
  const { s, act, net } = c
  const [open, setOpen] = useState(false)
  const me = s.players.find((p) => p.id === net?.me)
  if (!me || !net) return null
  const ready = s.ready.includes(me.id)
  const waiting = s.players.filter((p) => !s.ready.includes(p.id))
  return (
    <Modal>
      <div className="reveal">
        {!ready && !open && (
          <>
            <Avatar skin={me} size={64} />
            <div className="reveal-name">{me.name}</div>
            <p>{L('Karty rozdane. Zasłoń ekran i sprawdź swoją rolę.', 'Cards are dealt. Cover your screen and check your role.')}</p>
            <button
              className="btn big"
              onClick={() => {
                sfx.reveal()
                setOpen(true)
              }}
            >
              {L('Pokaż moją kartę', 'Show my card')}
            </button>
          </>
        )}
        {!ready && open && (
          <>
            <RoleCard s={s} player={me} />
            <button
              className="btn big"
              onClick={() => {
                sfx.click()
                act({ type: 'revealReady', playerId: me.id })
              }}
            >
              <T>{L('Zapamiętane — gotowe ✓', 'Got it — ready ✓')}</T>
            </button>
          </>
        )}
        {ready && (
          <>
            <h3 className="h2"><T>{L('Gotowe ✓', 'Ready ✓')}</T></h3>
            <p>{L('Czekamy, aż wszyscy obejrzą karty:', 'Waiting for everyone to see their cards:')}</p>
            <div className="waiting">
              {waiting.map((p) => (
                <span key={p.id} className={net.online.has(p.id) ? '' : 'offline'}>
                  <Avatar skin={p} size={16} /> {p.name}
                </span>
              ))}
            </div>
            {isHost(c) && (
              <button
                className="btn ghost small"
                onClick={() => waiting.forEach((p) => act({ type: 'revealReady', playerId: p.id }))}
              >
                {L('Nie czekaj — zaczynamy', 'Don’t wait — start')}
              </button>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

export function RecallModal({ c, onClose }: { c: Ctrl; onClose: () => void }) {
  const { s, net } = c
  const meP = net ? s.players.find((p) => p.id === net.me) ?? null : null
  const [who, setWho] = useState<Player | null>(meP)
  const [open, setOpen] = useState(!!meP)
  return (
    <Modal onClose={onClose}>
      <div className="reveal">
        {!who ? (
          <>
            <h3 className="h2">{L('Kto chce zerknąć na swoją kartę?', 'Who wants to peek at their card?')}</h3>
            <div className="pick-grid">
              {s.players.map((p) => (
                <button key={p.id} className="pick-card" onClick={() => setWho(p)}>
                  <Avatar skin={p} size={28} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </>
        ) : !open ? (
          <>
            <Avatar skin={who} size={64} />
            <div className="reveal-name">{who.name}</div>
            <p className="muted small">{L(`Tylko ${nameOf(c, who.id)} patrzy na ekran.`, `Only ${nameOf(c, who.id)} looks at the screen.`)}</p>
            <button className="btn big" onClick={() => setOpen(true)}>
              {L('Pokaż', 'Show')}
            </button>
          </>
        ) : (
          <>
            <RoleCard s={s} player={who} />
            <button className="btn big" onClick={onClose}>
              {L('Ukryj', 'Hide')}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}

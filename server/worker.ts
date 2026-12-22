import { DurableObject } from 'cloudflare:workers'
import { MAX_PLAYERS, createStartAction, initialState, reducer } from '../src/game/engine'
import { freeColor, parseSkin } from '../src/game/look'
import { clueRevealsWord } from '../src/game/text'
import type { Action, GameState } from '../src/game/types'
import { CODE_LENGTH, cleanName, type ClientMsg, type ServerMsg } from '../src/net/protocol'
import { parseCustomWords } from '../src/game/words'

interface Env {
  ROOM: DurableObjectNamespace<Room>
}

interface Attachment {
  clientId: string
  playerId: string | null
}

interface RoomData {
  code: string
  state: GameState
  /** clientId (sekret przeglądarki) -> id gracza (publiczne) */
  members: Record<string, string>
  hostId: string | null
}

const MAX_SOCKETS = 30
const ROOM_TTL_MS = 1000 * 60 * 60 * 24 * 2
const HOST_ONLY: Action['type'][] = [
  'settings',
  'movePlayer',
  'resetScores',
  'toLobby',
  'startVoting',
  'extraRound',
  'forceVotes',
]

export class Room extends DurableObject<Env> {
  private data: RoomData = { code: '', state: initialState(), members: {}, hostId: null }
  private rate = new Map<WebSocket, { at: number; n: number }>()

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // ping/pong bez budzenia obiektu — nie zużywa limitów
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<RoomData>('room')
      if (saved) {
        const state = { ...initialState(), ...saved.state }
        // online każdy głosuje sam; starsze pokoje mogły mieć włączone „gospodarz wskazuje”
        this.data = { ...saved, state: { ...state, settings: { ...state.settings, voteMode: 'secret' } } }
      }
    })
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Oczekiwano WebSocket', { status: 426 })
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response('Pokój jest przepełniony', { status: 429 })
    if (!this.data.code) this.data.code = new URL(req.url).pathname.split('/').pop() ?? ''
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ clientId: '', playerId: null } satisfies Attachment)
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    // własna lista haseł może być dłuższa niż zwykłe wiadomości
    if (typeof raw !== 'string' || raw.length > 20000 || this.limited(ws)) return
    let msg: ClientMsg
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    const att = ws.deserializeAttachment() as Attachment
    if (msg.t === 'hello') await this.hello(ws, msg)
    else if (msg.t === 'action' && att.playerId && msg.action && typeof msg.action === 'object') await this.act(ws, att.playerId, msg.action)
  }

  async webSocketClose(ws: WebSocket, code: number) {
    this.rate.delete(ws)
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye')
    } catch {
      /* już zamknięte */
    }
    this.fixHost(ws)
    this.broadcast(ws)
  }

  async webSocketError(ws: WebSocket) {
    this.rate.delete(ws)
    this.fixHost(ws)
    this.broadcast(ws)
  }

  async alarm() {
    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS)
      return
    }
    await this.ctx.storage.deleteAll()
    this.data = { code: this.data.code, state: initialState(), members: {}, hostId: null }
  }

  // ---------- logika ----------

  private limited(ws: WebSocket): boolean {
    const now = Date.now()
    const r = this.rate.get(ws) ?? { at: now, n: 0 }
    if (now - r.at > 1000) {
      r.at = now
      r.n = 0
    }
    r.n++
    this.rate.set(ws, r)
    return r.n > 15
  }

  private send(ws: WebSocket, msg: ServerMsg) {
    try {
      ws.send(JSON.stringify(msg))
    } catch {
      /* gniazdo zamknięte */
    }
  }

  private fatal(ws: WebSocket, message: string) {
    this.send(ws, { t: 'error', message, fatal: true })
    try {
      ws.close(4000, 'odmowa')
    } catch {
      /* już zamknięte */
    }
  }

  private onlineIds(except?: WebSocket): Set<string> {
    const ids = new Set<string>()
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue
      const a = ws.deserializeAttachment() as Attachment | null
      if (a?.playerId) ids.add(a.playerId)
    }
    return ids
  }

  private fixHost(except?: WebSocket) {
    const online = this.onlineIds(except)
    const { hostId, state } = this.data
    if (hostId && online.has(hostId) && state.players.some((p) => p.id === hostId)) return
    const next = state.players.find((p) => online.has(p.id))
    if (next && next.id !== hostId) {
      this.data.hostId = next.id
      void this.save()
    }
  }

  private async save() {
    await this.ctx.storage.put('room', this.data)
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS)
  }

  private async hello(ws: WebSocket, msg: Extract<ClientMsg, { t: 'hello' }>) {
    const clientId = String(msg.clientId ?? '').slice(0, 64)
    if (clientId.length < 8) return this.fatal(ws, 'Błędny identyfikator.')
    let s = this.data.state
    let playerId = this.data.members[clientId]
    if (!playerId || !s.players.some((p) => p.id === playerId)) {
      let name = cleanName(msg.name)
      if (!name) return this.fatal(ws, 'Podaj imię.')
      if (s.phase !== 'lobby' && s.phase !== 'results')
        return this.fatal(ws, 'W tym pokoju trwa gra. Dołącz, gdy runda się skończy.')
      if (s.players.length >= MAX_PLAYERS) return this.fatal(ws, `Pokój jest pełny (${MAX_PLAYERS}/${MAX_PLAYERS}).`)
      const taken = new Set(s.players.map((p) => p.name.toLowerCase()))
      if (taken.has(name.toLowerCase())) {
        let n = 2
        while (taken.has(`${name} ${n}`.toLowerCase())) n++
        name = `${name.slice(0, 13)} ${n}`
      }
      // wygląd z poprzedniego pokoju; gdy kolor jest zajęty, dostaje pierwszy wolny
      const skin = parseSkin(msg.skin)
      const color = freeColor(s.players, skin?.color)
      playerId = crypto.randomUUID()
      this.data.members[clientId] = playerId
      s = reducer(s, { type: 'addPlayer', id: playerId, name, color, look: skin?.look })
      this.data.state = s
    }
    ws.serializeAttachment({ clientId, playerId } satisfies Attachment)
    if (!this.data.hostId || !s.players.some((p) => p.id === this.data.hostId)) this.data.hostId = playerId
    this.fixHost()
    await this.save()
    this.broadcast()
  }

  private permit(pid: string, a: Action): Action | string {
    const s = this.data.state
    const host = pid === this.data.hostId
    if (HOST_ONLY.includes(a.type) && !host) return 'Tylko gospodarz może to zrobić.'
    if (a.type === 'settings') {
      const patch = { ...a.patch }
      delete patch.voteMode
      if ('lang' in patch && patch.lang !== 'pl' && patch.lang !== 'en') delete patch.lang
      if ('customWords' in patch)
        patch.customWords = Array.isArray(patch.customWords) ? parseCustomWords(patch.customWords.map(String).join('\n')) : []
      return { type: 'settings', patch }
    }
    if (HOST_ONLY.includes(a.type)) return a
    switch (a.type) {
      case 'start': {
        if (!host) return 'Tylko gospodarz może rozpocząć grę.'
        return createStartAction(s) ?? 'Potrzeba co najmniej 3 graczy.'
      }
      case 'removePlayer':
        return host || a.id === pid ? { type: 'removePlayer', id: String(a.id) } : 'Tylko gospodarz może usuwać graczy.'
      case 'renamePlayer': {
        if (a.id !== pid) return 'Możesz zmienić tylko swoje imię.'
        const name = cleanName(a.name)
        if (!name || s.players.some((p) => p.id !== pid && p.name.toLowerCase() === name.toLowerCase())) return 'To imię jest zajęte.'
        return { type: 'renamePlayer', id: pid, name }
      }
      case 'look': {
        if (a.id !== pid) return 'Możesz zmienić tylko swój wygląd.'
        const skin = parseSkin(a.skin)
        if (!skin) return 'Nieprawidłowy wygląd postaci.'
        if (s.players.some((p) => p.id !== pid && p.color === skin.color)) return 'Ten kolor jest już zajęty.'
        return { type: 'look', id: pid, skin }
      }
      case 'revealReady':
        return { type: 'revealReady', playerId: host ? String(a.playerId) : pid }
      case 'clue': {
        const turnId = s.order[s.turn]
        if (turnId === pid) {
          const text = a.text === null ? null : cleanName(String(a.text)).slice(0, 40) || null
          if (text && s.card && clueRevealsWord(text, s.card.word)) return 'Ta podpowiedź zdradza hasło!'
          return { type: 'clue', text }
        }
        if (host && a.text === null) return { type: 'clue', text: null }
        return 'To nie Twoja kolej.'
      }
      case 'vote':
        return { type: 'vote', voterId: pid, targetId: String(a.targetId) }
      case 'impostorGuess':
        return pid === s.impostorId ? { type: 'impostorGuess', playerId: pid, guess: String(a.guess).slice(0, 60) } : 'Nie jesteś impostorem.'
      case 'lastChanceGuess':
        return pid === s.impostorId ? { type: 'lastChanceGuess', guess: String(a.guess).slice(0, 60) } : 'Nie jesteś impostorem.'
      case 'endingDone':
        return a
      default:
        return 'Ta akcja nie jest dostępna online.'
    }
  }

  private async act(ws: WebSocket, pid: string, a: Action) {
    const res = this.permit(pid, a)
    if (typeof res === 'string') return this.send(ws, { t: 'error', message: res })
    const prev = this.data.state
    const next = reducer(prev, res)
    if (next === prev) return
    if (res.type === 'removePlayer') {
      for (const [cid, id] of Object.entries(this.data.members)) if (id === res.id) delete this.data.members[cid]
      for (const sock of this.ctx.getWebSockets()) {
        const att = sock.deserializeAttachment() as Attachment | null
        if (att?.playerId === res.id) this.fatal(sock, res.id === pid ? 'Opuszczono pokój.' : 'Gospodarz usunął Cię z pokoju.')
      }
    }
    this.data.state = next
    this.fixHost()
    await this.save()
    this.broadcast()
  }

  /** Każdy gracz dostaje swoją wersję stanu — bez cudzych sekretów. */
  private viewFor(pid: string | null): GameState {
    const s = this.data.state
    const reveal = s.phase === 'ending' || s.phase === 'results'
    // własne hasła widzi tylko gospodarz (reszta zna tylko ich liczbę), żeby impostor nie zgadywał z listy
    const settings = pid === this.data.hostId ? s.settings : { ...s.settings, customWords: (s.settings.customWords ?? []).map(() => '') }
    if (reveal || !s.card) return { ...s, settings, usedWords: [] }
    const isImp = pid === s.impostorId
    const card = isImp
      ? {
          word: '',
          hint: s.settings.hintMode === 'word' ? s.card.hint : '',
          category: s.settings.hintMode !== 'none' ? s.card.category : '',
        }
      : s.card
    const votes: Record<string, string> = {}
    for (const [voter, target] of Object.entries(s.votes)) votes[voter] = voter === pid ? target : '?'
    return {
      ...s,
      settings,
      card,
      votes,
      usedWords: [],
      impostorId: isImp || s.phase === 'lastChance' ? s.impostorId : null,
    }
  }

  private broadcast(except?: WebSocket) {
    const online = [...this.onlineIds(except)]
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue
      const att = ws.deserializeAttachment() as Attachment | null
      if (!att?.playerId) continue
      this.send(ws, {
        t: 'state',
        code: this.data.code,
        state: this.viewFor(att.playerId),
        you: att.playerId,
        hostId: this.data.hostId,
        online,
      })
    }
  }
}

const CORS = { 'Access-Control-Allow-Origin': '*' }

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    const m = url.pathname.match(new RegExp(`^/room/([A-Z0-9]{${CODE_LENGTH}})$`))
    if (m) return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req)
    if (url.pathname === '/') return new Response('Ognisko Kłamców – serwer działa 🔥', { headers: CORS })
    return new Response('Nie znaleziono', { status: 404, headers: CORS })
  },
}

var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// server/worker.ts
import { DurableObject } from "cloudflare:workers";

// src/game/text.ts
var DIACRITICS = {
  \u0105: "a",
  \u0107: "c",
  \u0119: "e",
  \u0142: "l",
  \u0144: "n",
  \u00F3: "o",
  \u015B: "s",
  \u017A: "z",
  \u017C: "z"
};
function normalize(s) {
  return s.toLowerCase().replace(/[ąćęłńóśźż]/g, (c) => DIACRITICS[c] ?? c).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
__name(normalize, "normalize");
function levenshtein(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}
__name(levenshtein, "levenshtein");
function isGuessCorrect(guess, word) {
  const g = normalize(guess).replace(/ /g, "");
  const w = normalize(word).replace(/ /g, "");
  if (!g) return false;
  if (g === w) return true;
  const tolerance = w.length >= 9 ? 2 : w.length >= 5 ? 1 : 0;
  if (levenshtein(g, w) <= tolerance) return true;
  if (w.length >= 5 && Math.abs(g.length - w.length) <= 2 && g.startsWith(w.slice(0, w.length - 1))) return true;
  return false;
}
__name(isGuessCorrect, "isGuessCorrect");
function clueRevealsWord(clue, word) {
  const c = normalize(clue).replace(/ /g, "");
  if (!c) return false;
  if (isGuessCorrect(clue, word)) return true;
  return normalize(word).split(" ").filter((part) => part.length >= 4).some((part) => c.includes(part.slice(0, Math.max(4, part.length - 2))));
}
__name(clueRevealsWord, "clueRevealsWord");

// src/game/words.ts
var RAW = [
  [
    "zwierzeta",
    "Zwierz\u0119ta",
    "\u017Cyrafa:sawanna|pingwin:l\xF3d|kangur:torba|sowa:noc|o\u015Bmiornica:macki|wielb\u0142\u0105d:pustynia|je\u017C:kolce|delfin:fale|paj\u0105k:sie\u0107|b\xF3br:tama|kameleon:kolor|s\u0142o\u0144:tr\u0105ba|lis:spryt|nietoperz:jaskinia|\u017C\xF3\u0142w:skorupa|papuga:pi\xF3ra|krokodyl:\u0142zy|wiewi\xF3rka:orzech|leniwiec:drzewo|mr\xF3wkojad:j\u0119zyk"
  ],
  [
    "jedzenie",
    "Jedzenie",
    "pierogi:farsz|pizza:W\u0142ochy|sushi:pa\u0142eczki|bigos:kapusta|nale\u015Bnik:patelnia|ros\xF3\u0142:niedziela|kebab:noc|popcorn:kino|og\xF3rek kiszony:s\u0142oik|czekolada:s\u0142odycz|frytki:ziemniak|lody:lato|jajecznica:\u015Bniadanie|\u017Curek:Wielkanoc|p\u0105czek:lukier|tort:urodziny|kanapka:szko\u0142a|gofry:nadmorze|schabowy:obiad"
  ],
  [
    "miejsca",
    "Miejsca",
    "szpital:lekarz|lotnisko:walizka|biblioteka:cisza|cmentarz:znicz|pla\u017Ca:piasek|wi\u0119zienie:krata|ko\u015Bci\xF3\u0142:dzwon|si\u0142ownia:pot|zoo:klatka|kino:ekran|stadion:kibice|latarnia morska:\u015Bwiat\u0142o|sauna:para|poczta:kolejka|piekarnia:poranek|cyrk:namiot|zamek:kr\xF3l|kopalnia:w\u0119giel|aquapark:zje\u017Cd\u017Calnia|apteka:recepta"
  ],
  [
    "zawody",
    "Zawody",
    "stra\u017Cak:drabina|chirurg:skalpel|pilot:chmury|kucharz:fartuch|listonosz:torba|nauczyciel:tablica|detektyw:lupa|fryzjer:no\u017Cyczki|astronauta:niewa\u017Cko\u015B\u0107|policjant:radiow\xF3z|hydraulik:rura|rolnik:traktor|dentysta:wiert\u0142o|kelner:napiwek|iluzjonista:kr\xF3lik|ratownik:gwizdek|s\u0119dzia:m\u0142otek|g\xF3rnik:he\u0142m|weterynarz:pies|klaun:nos"
  ],
  [
    "przedmioty",
    "Przedmioty",
    "parasol:deszcz|klucz:drzwi|lustro:odbicie|zegar:czas|\u015Bwieca:wosk|plecak:szko\u0142a|okulary:wzrok|no\u017Cyczki:ci\u0119cie|poduszka:sen|latarka:bateria|szczoteczka do z\u0119b\xF3w:pasta|drabina:wysoko\u015B\u0107|kompas:p\xF3\u0142noc|walizka:podr\xF3\u017C|m\u0142otek:gw\xF3\u017Ad\u017A|grzebie\u0144:w\u0142osy|widelec:talerz|pilot do telewizora:kanapa|portfel:pieni\u0105dze|k\u0142\xF3dka:szyfr"
  ],
  [
    "sport",
    "Sport",
    "pi\u0142ka no\u017Cna:bramka|szachy:plansza|boks:r\u0119kawice|narty:stok|p\u0142ywanie:basen|tenis:rakieta|skoki narciarskie:zima|kr\u0119gle:kula|golf:do\u0142ek|siatk\xF3wka:zagrywka|maraton:dystans|\u0142y\u017Cwy:piruet|wspinaczka:lina|surfing:deska|rzutki:tarcza|je\u017Adziectwo:siod\u0142o|koszyk\xF3wka:kosz|sumo:waga|paintball:farba"
  ],
  [
    "bajki",
    "Filmy i bajki",
    "Shrek:zielony|Harry Potter:r\xF3\u017Cd\u017Cka|Batman:Gotham|Kopciuszek:pantofelek|Titanic:g\xF3ra lodowa|Gwiezdne Wojny:galaktyka|Kr\xF3l Lew:sawanna|Pinokio:nos|Smerfy:niebieski|Spider-Man:sie\u0107|Kubu\u015B Puchatek:mi\xF3d|Muminki:dolina|Bolek i Lolek:bracia|Piraci z Karaib\xF3w:statek|Wied\u017Amin:medalion|Kevin sam w domu:\u015Bwi\u0119ta|Kraina Lodu:\u015Bnieg|Toy Story:zabawki|Gdzie jest Nemo:ocean"
  ],
  [
    "natura",
    "Natura i las",
    "grzyb:kapelusz|mech:wilgo\u0107|wulkan:lawa|t\u0119cza:kolory|burza:piorun|wodospad:szum|jaskinia:ciemno\u015B\u0107|mg\u0142a:poranek|ksi\u0119\u017Cyc:noc|ognisko:iskry|mrowisko:praca|bagno:b\u0142oto|jezioro:\u0142\xF3dka|g\xF3ra:szczyt|pustynia:upa\u0142|kaktus:doniczka|szyszka:sosna|papro\u0107:noc \u015Bwi\u0119toja\u0144ska|zorza polarna:p\xF3\u0142noc|trz\u0119sienie ziemi:wstrz\u0105s"
  ],
  [
    "transport",
    "Transport",
    "rower:peda\u0142y|\u0142\xF3d\u017A podwodna:g\u0142\u0119bina|tramwaj:szyny|helikopter:\u015Bmig\u0142o|balon:kosz|hulajnoga:chodnik|statek:kotwica|rakieta:start|metro:tunel|taks\xF3wka:kierowca|karetka:syrena|sanie:\u015Bnieg|traktor:pole|motocykl:kask|autobus:przystanek|gondola:Wenecja|kolejka g\xF3rska:pisk|samolot:skrzyd\u0142a|w\xF3zek sklepowy:zakupy"
  ],
  [
    "muzyka",
    "Muzyka",
    "gitara:struny|perkusja:pa\u0142eczki|fortepian:klawisze|tr\u0105bka:jazz|skrzypce:smyczek|mikrofon:scena|karaoke:fa\u0142sz|akordeon:wesele|harfa:anio\u0142|dudy:Szkocja|DJ:impreza|ch\xF3r:g\u0142osy|koncert:bilety|flet:dmuchanie|s\u0142uchawki:uszy|ko\u0142ysanka:dziecko|hymn:stadion|winyl:gramofon"
  ],
  [
    "dom",
    "Dom",
    "lod\xF3wka:zimno|pralka:skarpetki|kanapa:salon|wanna:piana|kominek:ciep\u0142o|strych:kurz|piwnica:schody|odkurzacz:ha\u0142as|mikrofal\xF3wka:podgrzewanie|firanka:okno|dzwonek do drzwi:go\u015Bcie|\u0142\xF3\u017Cko pi\u0119trowe:rodze\u0144stwo|toster:chleb|\u017Cyrandol:sufit|wycieraczka:buty|balkon:widok|prysznic:woda|kosz na \u015Bmieci:worek"
  ],
  [
    "technologia",
    "Technologia",
    "smartfon:ekran|internet:sie\u0107|robot:metal|drukarka:papier|selfie:u\u015Bmiech|has\u0142o:bezpiecze\u0144stwo|dron:widok|konsola:pad|wirus komputerowy:infekcja|emoji:emocje|podcast:s\u0142uchawki|GPS:mapa|sztuczna inteligencja:przysz\u0142o\u015B\u0107|powerbank:pr\u0105d|YouTube:filmiki|klawiatura:litery|\u0142adowarka:kabel|aparat:zdj\u0119cie"
  ],
  [
    "fantastyka",
    "Fantastyka i kosmos",
    "smok:skrzyd\u0142a|wampir:k\u0142y|kosmita:UFO|zombie:m\xF3zg|czarodziej:kapelusz|syrenka:ogon|duch:prze\u015Bcierad\u0142o|wilko\u0142ak:pe\u0142nia|jednoro\u017Cec:r\xF3g|czarna dziura:grawitacja|kometa:warkocz|planeta:orbita|Mars:czerwie\u0144|rycerz:zbroja|czarownica:miot\u0142a|krasnoludek:czapka|wr\xF3\u017Cka:skrzyde\u0142ka|mumia:banda\u017Ce|astronauta na Ksi\u0119\u017Cycu:krok"
  ],
  [
    "swieta",
    "\u015Awi\u0119ta i okazje",
    "Wigilia:op\u0142atek|Sylwester:fajerwerki|Halloween:dynia|wesele:oczepiny|urodziny:\u015Bwieczki|Walentynki:serce|Wielkanoc:pisanki|Andrzejki:wosk|Dzie\u0144 Dziecka:czerwiec|matura:stres|Miko\u0142ajki:grudzie\u0144|studni\xF3wka:polonez|komunia:rower|urlop:odpoczynek|\u015Bmigus-dyngus:woda|Dzie\u0144 Babci:laurka|kawalerski:\u015Bwiadek|pierwszy dzie\u0144 szko\u0142y:wrzesie\u0144"
  ],
  [
    "polska",
    "Polska",
    "Kopernik:S\u0142o\u0144ce|Chopin:nokturn|Wawel:Krak\xF3w|krem\xF3wka:Wadowice|Ba\u0142tyk:mewa|Zakopane:Krup\xF3wki|polonez:taniec|Mazury:\u017Cagle|maluch:PRL|Pan Tadeusz:Litwo|Biedronka:zakupy|disco polo:remiza|Pa\u0142ac Kultury:Warszawa|Maria Sk\u0142odowska-Curie:Nobel|Ma\u0142ysz:w\u0105sy|smok wawelski:siarka|Rysy:szczyt|bursztyn:pla\u017Ca|oscypek:g\xF3ral"
  ],
  [
    "czynnosci",
    "Czynno\u015Bci",
    "chrapanie:noc|kichanie:katar|ziewanie:zm\u0119czenie|\u0142askotki:\u015Bmiech|gwizdanie:usta|\u017Conglowanie:pi\u0142eczki|malowanie:p\u0119dzel|w\u0119dkowanie:cierpliwo\u015B\u0107|opalanie:krem|sprz\u0105tanie:porz\u0105dek|przeprowadzka:karton|nurkowanie:butla|randka:kwiaty|lunatykowanie:sen|odchudzanie:waga|\u015Bci\u0105ganie na te\u015Bcie:kartka|zakupy online:kurier|prasowanie:koszula|medytacja:spok\xF3j"
  ]
];
var CATEGORIES = RAW.map(([id, name, data]) => ({
  id,
  name,
  words: data.split("|").map((pair) => {
    const [word, hint] = pair.split(":");
    return { word: word.trim(), hint: (hint ?? "").trim(), category: name };
  })
}));
var ALL_CATEGORY_IDS = CATEGORIES.map((c) => c.id);
var WORD_COUNT = CATEGORIES.reduce((n, c) => n + c.words.length, 0);

// src/game/engine.ts
var MIN_PLAYERS = 3;
var MAX_PLAYERS = 12;
var defaultSettings = {
  rounds: 2,
  hintMode: "category",
  voteMode: "secret",
  lastChance: true,
  categories: ALL_CATEGORY_IDS
};
function initialState() {
  return {
    phase: "lobby",
    players: [],
    settings: defaultSettings,
    card: null,
    impostorId: null,
    order: [],
    round: 1,
    totalRounds: defaultSettings.rounds,
    turn: 0,
    cluesDone: false,
    clues: [],
    revealIndex: 0,
    revealOpen: false,
    ready: [],
    votes: {},
    eliminatedId: null,
    outcome: null,
    usedWords: [],
    gameNo: 0
  };
}
__name(initialState, "initialState");
function createStartAction(s, rand = Math.random) {
  if (s.players.length < MIN_PLAYERS) return null;
  const cats = CATEGORIES.filter((c) => s.settings.categories.includes(c.id));
  const pool = (cats.length ? cats : CATEGORIES).flatMap((c) => c.words);
  const fresh = pool.filter((w) => !s.usedWords.includes(w.word));
  const from = fresh.length ? fresh : pool;
  const card = from[Math.floor(rand() * from.length)];
  const impostor = s.players[Math.floor(rand() * s.players.length)];
  const start = Math.floor(rand() * s.players.length);
  const ids = s.players.map((p) => p.id);
  const order = [...ids.slice(start), ...ids.slice(0, start)];
  return { type: "start", card, impostorId: impostor.id, order };
}
__name(createStartAction, "createStartAction");
function finish(s, outcome) {
  const players = s.players.map((p) => {
    const isImp = p.id === s.impostorId;
    let bonus = 0;
    if (outcome.winner === "crew" && !isImp) bonus = 1;
    if (outcome.winner === "impostor" && isImp) bonus = outcome.reason === "guessRight" ? 3 : 2;
    return bonus ? { ...p, score: p.score + bonus } : p;
  });
  return { ...s, players, outcome, phase: "ending" };
}
__name(finish, "finish");
function resolveVotes(s, votes) {
  const tally = {};
  for (const target of Object.values(votes)) tally[target] = (tally[target] ?? 0) + 1;
  const max = Math.max(0, ...Object.values(tally));
  const top = Object.keys(tally).filter((id) => tally[id] === max);
  const next = { ...s, votes };
  if (top.length !== 1) return finish(next, { winner: "impostor", reason: "tie", eliminatedId: null });
  const eliminatedId = top[0];
  if (eliminatedId === s.impostorId) {
    if (s.settings.lastChance) return { ...next, eliminatedId, phase: "lastChance" };
    return finish({ ...next, eliminatedId }, { winner: "crew", reason: "impostorCaught", eliminatedId });
  }
  return finish({ ...next, eliminatedId }, { winner: "impostor", reason: "innocentVoted", eliminatedId });
}
__name(resolveVotes, "resolveVotes");
function reducer(s, a) {
  switch (a.type) {
    case "addPlayer": {
      if (s.phase !== "lobby" && s.phase !== "results" || s.players.length >= MAX_PLAYERS) return s;
      return { ...s, players: [...s.players, { id: a.id, name: a.name, color: a.color, score: 0 }] };
    }
    case "removePlayer":
      if (s.phase !== "lobby" && s.phase !== "results") return s;
      return { ...s, players: s.players.filter((p) => p.id !== a.id) };
    case "renamePlayer":
      return { ...s, players: s.players.map((p) => p.id === a.id ? { ...p, name: a.name } : p) };
    case "movePlayer": {
      if (s.phase !== "lobby") return s;
      const i = s.players.findIndex((p) => p.id === a.id);
      const j = i + a.dir;
      if (i < 0 || j < 0 || j >= s.players.length) return s;
      const players = [...s.players];
      [players[i], players[j]] = [players[j], players[i]];
      return { ...s, players };
    }
    case "settings":
      return { ...s, settings: { ...s.settings, ...a.patch } };
    case "start": {
      if (s.players.length < MIN_PLAYERS) return s;
      if (s.phase !== "lobby" && s.phase !== "results") return s;
      return {
        ...s,
        phase: "reveal",
        card: a.card,
        impostorId: a.impostorId,
        order: a.order,
        round: 1,
        totalRounds: s.settings.rounds,
        turn: 0,
        cluesDone: false,
        clues: [],
        revealIndex: 0,
        revealOpen: false,
        ready: [],
        votes: {},
        eliminatedId: null,
        outcome: null,
        usedWords: [...s.usedWords, a.card.word].slice(-150),
        gameNo: s.gameNo + 1
      };
    }
    case "revealOpen":
      return s.phase === "reveal" ? { ...s, revealOpen: true } : s;
    case "revealNext": {
      if (s.phase !== "reveal") return s;
      if (s.revealIndex + 1 >= s.players.length) return { ...s, phase: "clues", revealOpen: false };
      return { ...s, revealIndex: s.revealIndex + 1, revealOpen: false };
    }
    case "revealReady": {
      if (s.phase !== "reveal" || s.ready.includes(a.playerId)) return s;
      const ready = [...s.ready, a.playerId];
      if (s.players.every((p) => ready.includes(p.id))) return { ...s, ready, phase: "clues" };
      return { ...s, ready };
    }
    case "clue": {
      if (s.phase !== "clues" || s.cluesDone) return s;
      const text = a.text?.trim() || null;
      const clue = { id: s.clues.length + 1, playerId: s.order[s.turn], text, round: s.round };
      let turn = s.turn + 1;
      let round = s.round;
      let cluesDone = false;
      if (turn >= s.order.length) {
        turn = 0;
        if (round >= s.totalRounds) cluesDone = true;
        else round++;
      }
      return { ...s, clues: [...s.clues, clue], turn, round, cluesDone };
    }
    case "extraRound":
      if (s.phase !== "clues" || !s.cluesDone) return s;
      return { ...s, cluesDone: false, totalRounds: s.totalRounds + 1, round: s.round + 1, turn: 0 };
    case "startVoting":
      if (s.phase !== "clues") return s;
      return { ...s, phase: "voting", votes: {} };
    case "vote": {
      if (s.phase !== "voting" || a.voterId === a.targetId) return s;
      const votes = { ...s.votes, [a.voterId]: a.targetId };
      if (Object.keys(votes).length >= s.players.length) return resolveVotes(s, votes);
      return { ...s, votes };
    }
    case "forceVotes":
      if (s.phase !== "voting" || Object.keys(s.votes).length === 0) return s;
      return resolveVotes(s, s.votes);
    case "openVote":
      if (s.phase !== "voting") return s;
      return resolveVotes(s, { __group: a.targetId });
    case "impostorGuess": {
      if (s.phase !== "clues" && s.phase !== "voting" || a.playerId !== s.impostorId || !s.card) return s;
      const right = isGuessCorrect(a.guess, s.card.word);
      return finish(s, {
        winner: right ? "impostor" : "crew",
        reason: right ? "guessRight" : "guessWrong",
        eliminatedId: null,
        guess: a.guess.trim()
      });
    }
    case "lastChanceGuess": {
      if (s.phase !== "lastChance" || !s.card) return s;
      const right = isGuessCorrect(a.guess, s.card.word);
      return finish(s, {
        winner: right ? "impostor" : "crew",
        reason: right ? "lastChanceRight" : "lastChanceWrong",
        eliminatedId: s.eliminatedId,
        guess: a.guess.trim()
      });
    }
    case "endingDone":
      return s.phase === "ending" ? { ...s, phase: "results" } : s;
    case "toLobby":
      return { ...s, phase: "lobby", revealOpen: false };
    case "resetScores":
      return { ...s, players: s.players.map((p) => ({ ...p, score: 0 })) };
  }
}
__name(reducer, "reducer");

// src/net/protocol.ts
var CODE_LENGTH = 5;
function cleanName(raw) {
  return String(raw ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 16);
}
__name(cleanName, "cleanName");

// server/worker.ts
var MAX_SOCKETS = 30;
var ROOM_TTL_MS = 1e3 * 60 * 60 * 24 * 2;
var HOST_ONLY = [
  "settings",
  "movePlayer",
  "resetScores",
  "toLobby",
  "startVoting",
  "extraRound",
  "forceVotes",
  "openVote"
];
var Room = class extends DurableObject {
  static {
    __name(this, "Room");
  }
  data = { code: "", state: initialState(), members: {}, hostId: null };
  rate = /* @__PURE__ */ new Map();
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get("room");
      if (saved) this.data = { ...saved, state: { ...initialState(), ...saved.state } };
    });
  }
  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Oczekiwano WebSocket", { status: 426 });
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response("Pok\xF3j jest przepe\u0142niony", { status: 429 });
    if (!this.data.code) this.data.code = new URL(req.url).pathname.split("/").pop() ?? "";
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ clientId: "", playerId: null });
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 4e3 || this.limited(ws)) return;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const att = ws.deserializeAttachment();
    if (msg.t === "hello") await this.hello(ws, msg);
    else if (msg.t === "action" && att.playerId && msg.action && typeof msg.action === "object") await this.act(ws, att.playerId, msg.action);
  }
  async webSocketClose(ws, code) {
    this.rate.delete(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1e3 : code, "bye");
    } catch {
    }
    this.fixHost(ws);
    this.broadcast(ws);
  }
  async webSocketError(ws) {
    this.rate.delete(ws);
    this.fixHost(ws);
    this.broadcast(ws);
  }
  async alarm() {
    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
      return;
    }
    await this.ctx.storage.deleteAll();
    this.data = { code: this.data.code, state: initialState(), members: {}, hostId: null };
  }
  // ---------- logika ----------
  limited(ws) {
    const now = Date.now();
    const r = this.rate.get(ws) ?? { at: now, n: 0 };
    if (now - r.at > 1e3) {
      r.at = now;
      r.n = 0;
    }
    r.n++;
    this.rate.set(ws, r);
    return r.n > 15;
  }
  send(ws, msg) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
    }
  }
  fatal(ws, message) {
    this.send(ws, { t: "error", message, fatal: true });
    try {
      ws.close(4e3, "odmowa");
    } catch {
    }
  }
  onlineIds(except) {
    const ids = /* @__PURE__ */ new Set();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const a = ws.deserializeAttachment();
      if (a?.playerId) ids.add(a.playerId);
    }
    return ids;
  }
  fixHost(except) {
    const online = this.onlineIds(except);
    const { hostId, state } = this.data;
    if (hostId && online.has(hostId) && state.players.some((p) => p.id === hostId)) return;
    const next = state.players.find((p) => online.has(p.id));
    if (next && next.id !== hostId) {
      this.data.hostId = next.id;
      void this.save();
    }
  }
  async save() {
    await this.ctx.storage.put("room", this.data);
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
  }
  async hello(ws, msg) {
    const clientId = String(msg.clientId ?? "").slice(0, 64);
    if (clientId.length < 8) return this.fatal(ws, "B\u0142\u0119dny identyfikator.");
    let s = this.data.state;
    let playerId = this.data.members[clientId];
    if (!playerId || !s.players.some((p) => p.id === playerId)) {
      let name = cleanName(msg.name);
      if (!name) return this.fatal(ws, "Podaj imi\u0119.");
      if (s.phase !== "lobby" && s.phase !== "results")
        return this.fatal(ws, "W tym pokoju trwa gra. Do\u0142\u0105cz, gdy runda si\u0119 sko\u0144czy.");
      if (s.players.length >= MAX_PLAYERS) return this.fatal(ws, `Pok\xF3j jest pe\u0142ny (${MAX_PLAYERS}/${MAX_PLAYERS}).`);
      const taken = new Set(s.players.map((p) => p.name.toLowerCase()));
      if (taken.has(name.toLowerCase())) {
        let n = 2;
        while (taken.has(`${name} ${n}`.toLowerCase())) n++;
        name = `${name.slice(0, 13)} ${n}`;
      }
      const used = new Set(s.players.map((p) => p.color));
      let color = 0;
      while (used.has(color)) color++;
      playerId = crypto.randomUUID();
      this.data.members[clientId] = playerId;
      s = reducer(s, { type: "addPlayer", id: playerId, name, color });
      this.data.state = s;
    }
    ws.serializeAttachment({ clientId, playerId });
    if (!this.data.hostId || !s.players.some((p) => p.id === this.data.hostId)) this.data.hostId = playerId;
    this.fixHost();
    await this.save();
    this.broadcast();
  }
  permit(pid, a) {
    const s = this.data.state;
    const host = pid === this.data.hostId;
    if (HOST_ONLY.includes(a.type)) return host ? a : "Tylko gospodarz mo\u017Ce to zrobi\u0107.";
    switch (a.type) {
      case "start": {
        if (!host) return "Tylko gospodarz mo\u017Ce rozpocz\u0105\u0107 gr\u0119.";
        return createStartAction(s) ?? "Potrzeba co najmniej 3 graczy.";
      }
      case "removePlayer":
        return host || a.id === pid ? { type: "removePlayer", id: String(a.id) } : "Tylko gospodarz mo\u017Ce usuwa\u0107 graczy.";
      case "renamePlayer": {
        if (a.id !== pid) return "Mo\u017Cesz zmieni\u0107 tylko swoje imi\u0119.";
        const name = cleanName(a.name);
        if (!name || s.players.some((p) => p.id !== pid && p.name.toLowerCase() === name.toLowerCase())) return "To imi\u0119 jest zaj\u0119te.";
        return { type: "renamePlayer", id: pid, name };
      }
      case "revealReady":
        return { type: "revealReady", playerId: host ? String(a.playerId) : pid };
      case "clue": {
        const turnId = s.order[s.turn];
        if (turnId === pid) {
          const text = a.text === null ? null : cleanName(String(a.text)).slice(0, 40) || null;
          if (text && s.card && clueRevealsWord(text, s.card.word)) return "Ta podpowied\u017A zdradza has\u0142o!";
          return { type: "clue", text };
        }
        if (host && a.text === null) return { type: "clue", text: null };
        return "To nie Twoja kolej.";
      }
      case "vote":
        return { type: "vote", voterId: pid, targetId: String(a.targetId) };
      case "impostorGuess":
        return pid === s.impostorId ? { type: "impostorGuess", playerId: pid, guess: String(a.guess).slice(0, 60) } : "Nie jeste\u015B impostorem.";
      case "lastChanceGuess":
        return pid === s.impostorId ? { type: "lastChanceGuess", guess: String(a.guess).slice(0, 60) } : "Nie jeste\u015B impostorem.";
      case "endingDone":
        return a;
      default:
        return "Ta akcja nie jest dost\u0119pna online.";
    }
  }
  async act(ws, pid, a) {
    const res = this.permit(pid, a);
    if (typeof res === "string") return this.send(ws, { t: "error", message: res });
    const prev = this.data.state;
    const next = reducer(prev, res);
    if (next === prev) return;
    if (res.type === "removePlayer") {
      for (const [cid, id] of Object.entries(this.data.members)) if (id === res.id) delete this.data.members[cid];
      for (const sock of this.ctx.getWebSockets()) {
        const att = sock.deserializeAttachment();
        if (att?.playerId === res.id) this.fatal(sock, res.id === pid ? "Opuszczono pok\xF3j." : "Gospodarz usun\u0105\u0142 Ci\u0119 z pokoju.");
      }
    }
    this.data.state = next;
    this.fixHost();
    await this.save();
    this.broadcast();
  }
  /** Każdy gracz dostaje swoją wersję stanu — bez cudzych sekretów. */
  viewFor(pid) {
    const s = this.data.state;
    const reveal = s.phase === "ending" || s.phase === "results";
    if (reveal || !s.card) return { ...s, usedWords: [] };
    const isImp = pid === s.impostorId;
    const card = isImp ? {
      word: "",
      hint: s.settings.hintMode === "word" ? s.card.hint : "",
      category: s.settings.hintMode !== "none" ? s.card.category : ""
    } : s.card;
    const votes = {};
    for (const [voter, target] of Object.entries(s.votes)) votes[voter] = voter === pid ? target : "?";
    return {
      ...s,
      card,
      votes,
      usedWords: [],
      impostorId: isImp || s.phase === "lastChance" ? s.impostorId : null
    };
  }
  broadcast(except) {
    const online = [...this.onlineIds(except)];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const att = ws.deserializeAttachment();
      if (!att?.playerId) continue;
      this.send(ws, {
        t: "state",
        code: this.data.code,
        state: this.viewFor(att.playerId),
        you: att.playerId,
        hostId: this.data.hostId,
        online
      });
    }
  }
};
var CORS = { "Access-Control-Allow-Origin": "*" };
var worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(new RegExp(`^/room/([A-Z0-9]{${CODE_LENGTH}})$`));
    if (m) return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    if (url.pathname === "/") return new Response("Ognisko K\u0142amc\xF3w \u2013 serwer dzia\u0142a \u{1F525}", { headers: CORS });
    return new Response("Nie znaleziono", { status: 404, headers: CORS });
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-vh22m9/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-vh22m9/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Room,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map

export type Lang = 'pl' | 'en'

let current: Lang = 'pl'

export function defaultLang(): Lang {
  return typeof navigator !== 'undefined' && !navigator.language.toLowerCase().startsWith('pl') ? 'en' : 'pl'
}

/** Ustawiane w App przy każdym renderze, więc całe drzewo widzi bieżący język. */
export function setLang(l: Lang) {
  // moduł trafia też do serwera (typy), więc bez bezpośredniego odwołania do DOM
  const doc = (globalThis as { document?: { documentElement: { lang: string }; title: string } }).document
  if (current === l && doc?.documentElement.lang === l) return
  current = l
  if (!doc) return
  doc.documentElement.lang = l
  doc.title = l === 'en' ? 'Liars’ Campfire · impostor in a dark forest' : 'Ognisko Kłamców · impostor w ciemnym lesie'
}

export const getLang = () => current

/** Tekst w bieżącym języku: L('Zasady', 'Rules'). */
export const L = (pl: string, en: string) => (current === 'en' ? en : pl)

/** Komunikaty serwera przychodzą po polsku — tłumaczymy je po stronie klienta. */
const SERVER_EN: [RegExp, string][] = [
  [/^Błędny identyfikator\.$/, 'Invalid client id.'],
  [/^Podaj imię\.$/, 'Enter your name.'],
  [/^W tym pokoju trwa gra\..*$/, 'A game is in progress in this room. Join when the round ends.'],
  [/^Pokój jest pełny \((\d+)\/(\d+)\)\.$/, 'The room is full ($1/$2).'],
  [/^Pokój jest przepełniony$/, 'The room is full.'],
  [/^Tylko gospodarz może to zrobić\.$/, 'Only the host can do that.'],
  [/^Tylko gospodarz może rozpocząć grę\.$/, 'Only the host can start the game.'],
  [/^Potrzeba co najmniej 3 graczy\.$/, 'At least 3 players are needed.'],
  [/^Tylko gospodarz może usuwać graczy\.$/, 'Only the host can remove players.'],
  [/^Możesz zmienić tylko swoje imię\.$/, 'You can only change your own name.'],
  [/^To imię jest zajęte\.$/, 'That name is taken.'],
  [/^Ta podpowiedź zdradza hasło!$/, 'That clue gives the word away!'],
  [/^To nie Twoja kolej\.$/, 'It’s not your turn.'],
  [/^Nie jesteś impostorem\.$/, 'You are not the impostor.'],
  [/^Ta akcja nie jest dostępna online\.$/, 'This action is not available online.'],
  [/^Opuszczono pokój\.$/, 'You left the room.'],
  [/^Gospodarz usunął Cię z pokoju\.$/, 'The host removed you from the room.'],
  [/^Możesz zmienić tylko swój wygląd\.$/, 'You can only change your own look.'],
  [/^Nieprawidłowy wygląd postaci\.$/, 'Invalid character look.'],
  [/^Ten kolor jest już zajęty\.$/, 'That colour is already taken.'],
]

export function serverText(msg: string): string {
  if (current !== 'en') return msg
  for (const [re, en] of SERVER_EN) if (re.test(msg)) return msg.replace(re, en)
  return msg
}

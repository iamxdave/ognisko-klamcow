# 🔥 Ognisko Kłamców

Imprezowa gra w impostora w retro-pikselowym, ciemnym lesie. Jedna osoba przy ognisku **nie zna hasła**, reszta je zna.
Po kolei dajecie podpowiedzi, na końcu głosujecie, kto kłamie. A jeśli impostor wygra… lepiej nie siedzieć przy ognisku.

**Zagraj:** https://iamxdave.github.io/ognisko-klamcow/

## Tryby gry

- **Online** – gospodarz tworzy pokój i wysyła kod / link / QR. Każdy gra na swoim telefonie lub komputerze: widzi ognisko,
  swoją tajną kartę, wpisuje podpowiedź w swojej turze i głosuje u siebie. Po odświeżeniu strony wracasz na swoje miejsce.
- **Jedno urządzenie** – podajecie sobie telefon lub laptopa, działa bez internetu.

## Zasady

1. **Karty** – impostor nie zna hasła, ale może dostać podpowiedź (kategorię albo skojarzenie – do ustawienia).
2. **Podpowiedzi** – kolejka idzie w kółko od losowej osoby. Podpowiedź wpisujesz na czacie albo mówisz na głos i klikasz „dalej”. Podpowiedź nie może zawierać hasła.
3. **Zgadywanie** – impostor w każdej chwili może się ujawnić i wpisać hasło. Bez limitu czasu, ale jedna próba.
4. **Głosowanie** – każdy głosuje u siebie (albo gospodarz wskazuje po dyskusji). Remis = impostor ucieka.
5. **Ostatnia szansa** – złapany impostor może jeszcze zgadnąć hasło (opcjonalnie).

3–12 graczy w pokoju, ponad 600 haseł w 32 kategoriach.

## Uruchomienie lokalne

```bash
npm install
npm run server:dev   # serwer gry na ws://localhost:8787
npm run dev          # strona na http://localhost:5173
```

## Architektura

- **Frontend:** React + TypeScript + Vite, hostowany na GitHub Pages (deploy przez GitHub Actions przy każdym pushu na `main`).
- **Scena:** `<canvas>` 320×180 skalowany pixel-perfect – las, księżyc, mgła, świetliki, ognisko z cząsteczkami i dynamicznym światłem.
- **Serwer:** Cloudflare Worker + Durable Objects (`server/worker.ts`). Każdy pokój to osobny Durable Object, który:
  - trzyma stan gry i używa **tego samego reducera** co tryb lokalny (`src/game/engine.ts`),
  - sprawdza uprawnienia (tylko gracz w swojej turze może dać podpowiedź, tylko gospodarz startuje itd.),
  - wysyła każdemu graczowi jego własny widok stanu – impostor nie dostaje hasła, reszta nie wie, kto jest impostorem,
  - używa WebSocket Hibernation, więc bezczynne pokoje nic nie kosztują, a ping/pong nie budzi serwera.
- **Darmowy plan Cloudflare** wystarcza z dużym zapasem: test obciążeniowy 20 pokoi × 10 graczy (200 osób naraz) przeszedł bez błędów.

Wdrożenie serwera: `npx wrangler login`, potem `npm run server:deploy`. Adres serwera trafia do `.env.production` (`VITE_SERVER_URL`).

## Struktura

```
src/game/        logika gry – czysty reducer, typy, hasła, porównywanie tekstu
src/net/         protokół i połączenie z serwerem (auto-reconnect)
src/scene/       renderer canvas (las, postacie, animacje) + nakładka z imionami i dymkami
src/components/  UI: start, lobby, karty, podpowiedzi, głosowanie, wyniki
src/audio/       syntezowane efekty dźwiękowe
server/          Cloudflare Worker z pokojami (Durable Objects)
```

Fonty: [Jersey 10](https://fonts.google.com/specimen/Jersey+10) i [VT323](https://fonts.google.com/specimen/VT323) (OFL, przez Fontsource).

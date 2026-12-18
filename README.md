# 🔥 Ognisko Kłamców

Imprezowa gra w impostora w retro-pikselowym, ciemnym lesie. Jedna osoba przy ognisku **nie zna hasła**, reszta je zna.
Po kolei dajecie podpowiedzi, na końcu głosujecie, kto kłamie. A jeśli impostor wygra… lepiej nie siedzieć przy ognisku.

**Zagraj:** https://iamxdave.github.io/ognisko-klamcow/

## Zasady

1. **Karty** – każdy po kolei (na jednym urządzeniu) sprawdza swoją rolę. Impostor nie zna hasła, ale może dostać podpowiedź (kategorię albo skojarzenie – do ustawienia).
2. **Podpowiedzi** – kolejka idzie w kółko od losowej osoby. Podpowiedź wpisujesz na czacie albo mówisz na głos i klikasz „dalej”. Podpowiedź nie może zawierać hasła.
3. **Zgadywanie** – impostor w każdej chwili może się ujawnić i wpisać hasło. Bez limitu czasu, ale jedna próba.
4. **Głosowanie** – tajne (po kolei) albo wspólne (klikacie postać). Remis = impostor ucieka.
5. **Ostatnia szansa** – złapany impostor może jeszcze zgadnąć hasło (opcjonalnie).

3–12 graczy, ok. 300 haseł w 16 kategoriach.

## Uruchomienie lokalne

```bash
npm install
npm run dev
```

## Technologia

- React + TypeScript + Vite
- Scena rysowana na `<canvas>` w rozdzielczości 320×180 i skalowana bez wygładzania (pixel-perfect): las, księżyc, mgła, świetliki, ognisko z cząsteczkami i dynamicznym światłem z ditheringiem.
- Dźwięki generowane w Web Audio (trzask ogniska, wiatr, efekty 8-bit).
- Fonty: [Jersey 10](https://fonts.google.com/specimen/Jersey+10) i [VT323](https://fonts.google.com/specimen/VT323) (OFL, przez Fontsource).
- Deploy: GitHub Actions → GitHub Pages przy każdym pushu na `main`.

## Struktura

```
src/game/      logika gry – czysty reducer (engine.ts), typy, hasła, porównywanie tekstu
src/scene/     renderer canvas (las, postacie, animacje) + nakładka z imionami i dymkami
src/components UI: lobby, karty, podpowiedzi, głosowanie, wyniki
src/audio/     syntezowane efekty dźwiękowe
```

## Multiplayer (plan)

Cała logika jest w `src/game/engine.ts` jako czysty reducer: `(stan, akcja) => nowy stan`, a losowanie
odbywa się przed wysłaniem akcji. Dzięki temu tryb online można dodać bez przepisywania gry:

- serwer pokoju (np. PartyKit / Cloudflare Durable Objects albo Supabase Realtime – mają darmowe plany) trzyma stan i przyjmuje akcje,
- każdy gracz dostaje „widok” stanu bez cudzych sekretów (impostor nie dostaje hasła),
- każdy gracz widzi swoją kartę na własnym telefonie, a ekran ogniska może być np. na telewizorze.

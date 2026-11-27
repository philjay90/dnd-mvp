# Dungeon Party (working title)

An async, multiple-choice, multiplayer fantasy adventure for up to four friends, built on the 2024 fifth-edition rules (SRD 5.2.1). Phone-first, late-80s pixel-art look with a CRT effect.

## How it fits together
- `src/engine/` – the rules engine: seeded dice and the character builder. Plain TypeScript, no web code. The AI never rolls dice; this does.
- `src/app/` – the website (Next.js). Pages are screens: title, login, character builder, character sheet, party lobby.
- `supabase/migrations/` – the database tables and security rules. Each file is run once, in order, in Supabase's SQL editor.
- `tests/` – automated checks for the engine and the database rules (`npm test`).

## Settings (Vercel > Settings > Environment Variables)
See `.env.example`. Never commit real keys.

## Commands
- `npm run dev` – run locally
- `npm test` – run the checks
- `npm run build` – production build

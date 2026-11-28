-- Phil, 2026-11-28: every new character starts on the Low Tide and must reach
-- shore (a short solo tutorial) before joining a party.
-- The tutorial runs as an ordinary adventure inside a hidden one-person party.
alter table public.parties add column if not exists solo boolean not null default false;
alter table public.characters add column if not exists ashore boolean not null default false;

-- The Low Tide as a home base (Phil, 2026-11-29).
--
-- Where each character is: at the Low Tide, on the fishing boats back
-- (boat_eta = when they arrive, 12 hours after leaving), or ashore.
-- pack: up to 6 items carried on every adventure. stash: up to 30 items
-- left in Rafa's workshop. low_tide: what Bao and Rafa remember between
-- visits (Look/Talk progress, including the hidden "Gulls" quest and the
-- beacon tag it ends with).
--
-- Only the game server (secret key) writes these: players have no update
-- rights on characters, so nobody can hand themselves the beacon.
alter table public.characters add column if not exists at_low_tide boolean not null default false;
alter table public.characters add column if not exists boat_eta timestamptz;
alter table public.characters add column if not exists pack jsonb not null default '[]'::jsonb;
alter table public.characters add column if not exists stash jsonb not null default '[]'::jsonb;
alter table public.characters add column if not exists low_tide jsonb not null default '{}'::jsonb;

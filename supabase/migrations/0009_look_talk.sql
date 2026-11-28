-- Look, Talk and Kit (2026-11-28): personal actions beside the party vote.
--
-- adventures.rev guards the saved game state: every write bumps it, and a
-- write only lands if nobody else wrote since it was read. Personal actions
-- can arrive at the same moment as a turn resolving, so the turn number alone
-- is no longer enough of a lock.
alter table public.adventures add column if not exists rev int not null default 0;

-- Every Look/Talk/Kit action, written only by the game server (secret key).
-- It feeds the "while you waited" recap and, later, which interactions
-- players gravitate to (Phil's idea: keep the best ones).
create table if not exists public.adventure_actions (
  id bigint generated always as identity primary key,
  adventure_id uuid not null references public.adventures (id) on delete cascade,
  module_id text not null,
  turn int not null,
  scene_id text not null,
  seat_id text not null,
  kind text not null check (kind in ('look', 'talk', 'use')),
  action_id text not null,
  success boolean not null,
  log jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists adventure_actions_by_turn on public.adventure_actions (adventure_id, turn);
create index if not exists adventure_actions_by_action on public.adventure_actions (module_id, scene_id, kind, action_id);

alter table public.adventure_actions enable row level security;
create policy "members read actions" on public.adventure_actions for select
  using (exists (select 1 from adventures a where a.id = adventure_id and public.is_party_member(a.party_id)));

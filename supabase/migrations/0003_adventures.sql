-- Milestone 2: adventures, turns and votes.
-- Turn results are written only by the game server (with the secret key),
-- never directly by players, so nobody can fake a dice roll.

create table public.adventures (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties (id) on delete cascade,
  module_id text not null,
  module jsonb not null,      -- snapshot of the adventure, so later edits don't break a game in progress
  seats jsonb not null,       -- snapshot of who is playing and with which character
  state jsonb not null,
  turn int not null default 1,
  deadline timestamptz not null,
  status text not null default 'active' check (status in ('active', 'finished')),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create unique index one_active_adventure_per_party on public.adventures (party_id) where status = 'active';

create table public.adventure_turns (
  adventure_id uuid not null references public.adventures (id) on delete cascade,
  turn int not null,
  log jsonb not null,
  created_at timestamptz not null default now(),
  primary key (adventure_id, turn)
);

create table public.votes (
  adventure_id uuid not null references public.adventures (id) on delete cascade,
  turn int not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  choice_id text not null check (char_length(choice_id) between 1 and 40),
  use_override boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (adventure_id, turn, user_id)
);

alter table public.adventures enable row level security;
alter table public.adventure_turns enable row level security;
alter table public.votes enable row level security;

create policy "members read adventures" on public.adventures for select using (public.is_party_member(party_id));
create policy "members read turns" on public.adventure_turns for select
  using (exists (select 1 from adventures a where a.id = adventure_id and public.is_party_member(a.party_id)));
create policy "members read votes" on public.votes for select
  using (exists (select 1 from adventures a where a.id = adventure_id and public.is_party_member(a.party_id)));

-- Cast or change your vote for the CURRENT turn of an active adventure you are seated in.
create function public.cast_vote(a uuid, choice text, override boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare
  adv adventures%rowtype;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into adv from adventures where id = a;
  if adv.id is null or adv.status <> 'active' then raise exception 'That adventure is not running'; end if;
  if not exists (select 1 from jsonb_array_elements(adv.seats) s where s ->> 'id' = 'u:' || auth.uid()::text) then
    raise exception 'You are not playing in this adventure';
  end if;
  insert into votes (adventure_id, turn, user_id, choice_id, use_override)
    values (a, adv.turn, auth.uid(), choice, coalesce(override, false))
    on conflict (adventure_id, turn, user_id)
    do update set choice_id = excluded.choice_id, use_override = excluded.use_override, created_at = now();
end;
$$;

revoke execute on function public.cast_vote(uuid, text, boolean) from anon;

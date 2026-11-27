-- AI companions: game-controlled characters that fill empty party seats.
-- The roster lives in the game code (src/engine/companions.ts); the database
-- only records which companion sits in which party.

create table public.party_companions (
  party_id uuid not null references public.parties (id) on delete cascade,
  companion_id text not null check (companion_id ~ '^[a-z0-9_-]{2,30}$'),
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (party_id, companion_id)
);

alter table public.party_companions enable row level security;
create policy "members read companions" on public.party_companions for select
  using (public.is_party_member(party_id));
create policy "members dismiss companions" on public.party_companions for delete
  using (public.is_party_member(party_id));

-- Seats taken = human players + companions. Max 4.
create function public.party_seats(p uuid) returns int
language sql stable security definer set search_path = public as $$
  select (select count(*) from party_members where party_id = p)::int
       + (select count(*) from party_companions where party_id = p)::int;
$$;

create function public.add_companion(p uuid, cid text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_party_member(p) then raise exception 'You are not in that party'; end if;
  perform 1 from parties where id = p for update;
  if public.party_seats(p) >= 4 then raise exception 'That party is full (4 seats max)'; end if;
  insert into party_companions (party_id, companion_id, added_by) values (p, cid, auth.uid())
    on conflict do nothing;
end;
$$;

-- Joining now counts companions too. A companion never blocks a friend:
-- if the table is full of companions, one steps aside for the new player.
create or replace function public.join_party(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into pid from parties where invite_code = upper(trim(code));
  if pid is null then raise exception 'No party has that invite code'; end if;
  if exists (select 1 from party_members where party_id = pid and user_id = auth.uid()) then
    return pid;
  end if;
  perform 1 from parties where id = pid for update;
  if public.party_seats(pid) >= 4 then
    if exists (select 1 from party_companions where party_id = pid) then
      delete from party_companions
      where (party_id, companion_id) = (
        select party_id, companion_id from party_companions where party_id = pid
        order by added_at desc limit 1);
    else
      raise exception 'That party is full (4 players max)';
    end if;
  end if;
  insert into party_members (party_id, user_id) values (pid, auth.uid());
  return pid;
end;
$$;

revoke execute on function public.add_companion(uuid, text) from anon;

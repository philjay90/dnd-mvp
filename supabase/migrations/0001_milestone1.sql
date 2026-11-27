-- Milestone 1: accounts, characters, parties.
-- Safe to run once in the Supabase SQL editor.

-- Profiles: one row per signed-up user.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 24),
  created_at timestamptz not null default now()
);

-- Characters store only the player's CHOICES; the game rebuilds the sheet.
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 30),
  choices jsonb not null,
  scars int not null default 0, -- lasting penalty from being knocked out
  created_at timestamptz not null default now()
);
create index on public.characters (owner_id);

create table public.parties (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  invite_code text not null unique,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.party_members (
  party_id uuid not null references public.parties (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  joined_at timestamptz not null default now(),
  primary key (party_id, user_id)
);
create index on public.party_members (user_id);

-- Helper used by the security rules below. "security definer" lets it read
-- party_members without tripping over party_members' own rules.
create function public.is_party_member(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from party_members where party_id = p and user_id = auth.uid());
$$;

-- Do two users share a party? (So you can see your friends' characters.)
create function public.shares_party_with(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from party_members a join party_members b on a.party_id = b.party_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- Row-level security: every table is locked down, then opened row by row.
alter table public.profiles enable row level security;
alter table public.characters enable row level security;
alter table public.parties enable row level security;
alter table public.party_members enable row level security;

create policy "read own or party-mate profile" on public.profiles for select
  using (id = auth.uid() or public.shares_party_with(id));
create policy "create own profile" on public.profiles for insert with check (id = auth.uid());
create policy "update own profile" on public.profiles for update using (id = auth.uid());

create policy "read own or party-mate characters" on public.characters for select
  using (owner_id = auth.uid() or public.shares_party_with(owner_id));
create policy "create own characters" on public.characters for insert with check (owner_id = auth.uid());
create policy "delete own characters" on public.characters for delete using (owner_id = auth.uid());

create policy "members read party" on public.parties for select using (public.is_party_member(id));

create policy "members read members" on public.party_members for select using (public.is_party_member(party_id));
create policy "leave party" on public.party_members for delete using (user_id = auth.uid());

-- Creating and joining parties goes through these functions so the rules
-- (invite code, max 4 players) are enforced by the database itself.
create function public.create_party(party_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
  code text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  loop
    -- 6 characters, no look-alikes (0/O, 1/I/L).
    code := array_to_string(array(
      select substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1)
      from generate_series(1, 6)), '');
    exit when not exists (select 1 from parties where invite_code = code);
  end loop;
  insert into parties (name, invite_code, created_by) values (trim(party_name), code, auth.uid())
    returning id into new_id;
  insert into party_members (party_id, user_id) values (new_id, auth.uid());
  return new_id;
end;
$$;

create function public.join_party(code text) returns uuid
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
  -- Lock the party row so two people can't both take seat 4 at once.
  perform 1 from parties where id = pid for update;
  if (select count(*) from party_members where party_id = pid) >= 4 then
    raise exception 'That party is full (4 players max)';
  end if;
  insert into party_members (party_id, user_id) values (pid, auth.uid());
  return pid;
end;
$$;

-- Choose which of YOUR characters you bring to a party.
create function public.choose_party_character(p uuid, c uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from characters where id = c and owner_id = auth.uid()) then
    raise exception 'That is not your character';
  end if;
  update party_members set character_id = c where party_id = p and user_id = auth.uid();
  if not found then raise exception 'You are not in that party'; end if;
end;
$$;

revoke execute on function public.create_party(text) from anon;
revoke execute on function public.join_party(text) from anon;
revoke execute on function public.choose_party_character(uuid, uuid) from anon;

-- Create a profile automatically when someone signs up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dn text := left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 24);
begin
  if char_length(dn) < 2 then dn := 'Adventurer'; end if;
  insert into profiles (id, display_name) values (new.id, dn);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

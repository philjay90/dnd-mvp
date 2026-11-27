-- Milestone 3: AI-written adventures and generated scene art.

create table public.adventure_drafts (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties (id) on delete cascade,
  requested_by uuid references public.profiles (id) on delete set null,
  premise text check (premise is null or char_length(premise) <= 400),
  status text not null default 'queued'
    check (status in ('queued', 'writing', 'painting', 'ready', 'failed', 'used')),
  title text,
  blurb text,
  module jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.adventure_drafts (party_id, created_at desc);

alter table public.adventure_drafts enable row level security;
create policy "members read drafts" on public.adventure_drafts for select using (public.is_party_member(party_id));

-- Public bucket for generated scene images (written only by the game server).
insert into storage.buckets (id, name, public) values ('scene-art', 'scene-art', true)
  on conflict (id) do nothing;

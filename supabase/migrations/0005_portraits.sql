-- Pixel-art portraits for characters.
alter table public.characters
  add column portrait_url text,
  add column portrait_status text check (portrait_status in ('painting', 'ready', 'failed')),
  add column portrait_updated_at timestamptz,
  add column portraits_day date,
  add column portraits_today int not null default 0;

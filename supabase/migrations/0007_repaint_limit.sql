-- Phil, 2026-11-28: one repaint per player every 72 hours (new characters
-- always get their first portrait). Remember when each repaint happened.
alter table public.characters add column if not exists last_repaint_at timestamptz;

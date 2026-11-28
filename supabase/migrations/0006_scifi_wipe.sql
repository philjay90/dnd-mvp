-- 2026-11-28: the game moved from fantasy to a near-future sci-fi world.
-- Phil asked to wipe old characters and adventures (their species, classes and
-- companions no longer exist). Parties and their members are kept.
-- Run once by hand in the Supabase SQL editor, right before the deploy.
delete from public.adventures;          -- turns and votes go with them
delete from public.adventure_drafts;
delete from public.characters;          -- party seats keep the player, lose the character
delete from public.party_companions
  where companion_id not in ('brick', 'sefa', 'tick', 'ada', 'dagny', 'rook', 'vell', 'jax');

-- Cut-outs: an outline of the garment in each photo, traced by the stylist AI (free tier).
-- The app clips the photo to this outline, so the original photo is never changed.
-- Shape: {"v":1,"outline":[[x,y],...],"ar":1.33}  (x, y from 0 to 1 over the photo; ar = height / width)
--     or {"v":1,"none":true} when no garment was found.
-- Re-runnable.
alter table public.items add column if not exists cutout jsonb;

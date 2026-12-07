-- Private by default, for when the app has more than two users.
-- * You only see people you're connected to (closet shared either way, or on the same trip) — not every user.
-- * "Shared" outfits are only visible to people you have a closet-sharing connection with — not every user.
-- * Share your closet by typing someone's email (share_closet), instead of picking from a list of all users.
-- Re-runnable (policies already exist from 0001/0008, so they're altered in place).

-- Closet-sharing connection in either direction (I shared with them, or they shared with me).
create or replace function public.closet_connected(person uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select person = auth.uid()
      or exists (select 1 from public.closet_managers
                 where (owner_id = person and manager_id = auth.uid())
                    or (owner_id = auth.uid() and manager_id = person));
$$;

-- Anyone whose name I may see: closet connection, or we're on the same trip.
create or replace function public.is_connected(person uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.closet_connected(person)
      or exists (select 1 from public.trip_members a
                 join public.trip_members b on b.trip_id = a.trip_id
                 where a.user_id = auth.uid() and b.user_id = person);
$$;

-- Profiles (names): only yourself and people you're connected to.
alter policy profiles_select on public.profiles
  using (public.is_connected(id));

-- An item in a shared outfit is visible only to people connected to the outfit's owner.
create or replace function public.in_shared_outfit(item uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.outfit_items oi
    join public.outfits o on o.id = oi.outfit_id
    where oi.item_id = item and o.shared and public.closet_connected(o.owner_id)
  );
$$;

alter policy outfits_select on public.outfits
  using (public.can_view(owner_id) or (shared and public.closet_connected(owner_id)));

alter policy outfit_items_select on public.outfit_items using (
  exists (select 1 from public.outfits o where o.id = outfit_id
          and (public.can_view(o.owner_id) or (o.shared and public.closet_connected(o.owner_id))))
);
-- (items_select and the "photos: read shared" storage policy use in_shared_outfit, so they follow automatically.)

-- Share my closet with someone by email. Returns their id and name.
create or replace function public.share_closet(email text, level text default 'view') returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  target uuid;
  who text;
begin
  if auth.uid() is null then
    raise exception 'Please sign in again.';
  end if;
  if level not in ('view', 'edit') then
    raise exception 'Pick View or Edit.';
  end if;
  select u.id into target from auth.users u where lower(u.email) = lower(trim(share_closet.email));
  if target is null then
    raise exception 'No one has an account with that email yet.';
  end if;
  if target = auth.uid() then
    raise exception 'That''s your own email.';
  end if;
  insert into public.closet_managers (owner_id, manager_id, access)
  values (auth.uid(), target, level)
  on conflict (owner_id, manager_id) do update set access = excluded.access;
  select display_name into who from public.profiles where id = target;
  return json_build_object('id', target, 'name', who);
end $$;

revoke all on function public.share_closet(text, text) from public, anon;
grant execute on function public.share_closet(text, text) to authenticated;

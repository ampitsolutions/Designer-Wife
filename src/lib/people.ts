import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useAuth } from './auth';
import { listProfiles, type Profile } from './profiles';
import { supabase } from './supabase';

/**
 * Whose closet you're working in, and whose closets you can see or manage.
 * "People" = you + everyone who gave you EDIT access. "Viewable" also adds closets shared with you to view only.
 * Closets are private: profiles only returns people you're connected to (migration 0009).
 */
export type Access = 'view' | 'edit';
export type Person = { id: string; name: string; isMe: boolean; canEdit: boolean };
type Row = { owner_id: string; manager_id: string; access: Access | null };

type State = {
  activeId: string | null;
  viewable: Person[];
  /** Who I've shared MY closet with, and at what level. */
  grants: Record<string, Access>;
  profiles: Profile[];
  loadedFor: string | null;
};
let state: State = { activeId: null, viewable: [], grants: {}, profiles: [], loadedFor: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export async function loadPeople(me: string) {
  const [profiles, { data, error }] = await Promise.all([
    listProfiles(),
    supabase.from('closet_managers').select('*'),
  ]);
  if (error) throw error;
  const rows = (data ?? []) as Row[];
  // Before migration 0008 there's no access column: treat every grant as edit.
  const level = (r: Row): Access => (r.access === 'view' ? 'view' : 'edit');
  const name = (id: string) => profiles.find((p) => p.id === id)?.display_name || 'Partner';
  const shared = rows.filter((r) => r.manager_id === me);
  const viewable: Person[] = [
    { id: me, name: name(me), isMe: true, canEdit: true },
    ...shared.map((r) => ({ id: r.owner_id, name: name(r.owner_id), isMe: false, canEdit: level(r) === 'edit' })),
  ];
  const activeStillValid = state.activeId && viewable.some((p) => p.id === state.activeId);
  set({
    viewable,
    profiles,
    grants: Object.fromEntries(rows.filter((r) => r.owner_id === me).map((r) => [r.manager_id, level(r)])),
    activeId: activeStillValid ? state.activeId : me,
    loadedFor: me,
  });
}

export function clearPeople() {
  set({ activeId: null, viewable: [], grants: {}, profiles: [], loadedFor: null });
}

/** Share MY closet with someone: none, view only, or edit. */
export async function setAccess(me: string, personId: string, access: Access | 'none') {
  const current = state.grants[personId];
  const q = supabase.from('closet_managers');
  const { error } =
    access === 'none'
      ? await q.delete().eq('owner_id', me).eq('manager_id', personId)
      : current
        ? await q.update({ access }).eq('owner_id', me).eq('manager_id', personId)
        : await q.insert({ owner_id: me, manager_id: personId, access });
  if (error) throw error;
  await loadPeople(me);
}

/** Share MY closet with someone by their account email. Returns their name. */
export async function shareByEmail(me: string, email: string, access: Access) {
  const { data, error } = await supabase.rpc('share_closet', { email: email.trim(), level: access });
  if (error) throw error;
  await loadPeople(me);
  return (data as { id: string; name: string | null } | null)?.name ?? null;
}

/** Stop seeing or managing someone else's closet. */
export async function stepDown(me: string, ownerId: string) {
  const { error } = await supabase.from('closet_managers').delete().eq('owner_id', ownerId).eq('manager_id', me);
  if (error) throw error;
  await loadPeople(me);
}

export function usePeople() {
  const { session } = useAuth();
  const me = session?.user.id;
  const snap = useSyncExternalStore(subscribe, () => state);

  useEffect(() => {
    if (me && snap.loadedFor !== me) loadPeople(me).catch(() => {});
  }, [me, snap.loadedFor]);

  const self: Person | null = me ? { id: me, name: 'Me', isMe: true, canEdit: true } : null;
  const viewable = snap.viewable.length ? snap.viewable : self ? [self] : [];
  const people = viewable.filter((p) => p.canEdit);
  // The closet picked on the Closet tab (may be view-only).
  const viewing = viewable.find((p) => p.id === (snap.activeId ?? me)) ?? self;
  // The closet new things go into: the picked one if you can edit it, otherwise yours.
  const active = viewing?.canEdit ? viewing : self;
  const activeId = active?.id ?? null;
  const setActive = useCallback((id: string) => set({ activeId: id }), []);
  const nameOf = useCallback(
    (id: string | null | undefined) =>
      !id ? '' : id === me ? 'You' : snap.profiles.find((p) => p.id === id)?.display_name || 'Partner',
    [me, snap.profiles],
  );
  const canManage = useCallback(
    (id: string | null | undefined) => !!id && snap.viewable.some((p) => p.id === id && p.canEdit),
    [snap.viewable],
  );

  return {
    me,
    /** You + closets you can edit. */
    people,
    /** You + every closet shared with you (view or edit). */
    viewable,
    viewing,
    viewingId: viewing?.id ?? null,
    active,
    activeId,
    setActive,
    grants: snap.grants,
    profiles: snap.profiles,
    nameOf,
    canManage: (id: string | null | undefined) => (id && id === me) || canManage(id),
    reload: () => (me ? loadPeople(me) : Promise.resolve()),
  };
}

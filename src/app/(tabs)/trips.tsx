import { errorText } from '@/lib/errors';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Empty, Fab } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { formatRange, today } from '@/lib/dates';
import { listTrips, type Trip } from '@/lib/trips';
import { CardRow, toCardRows } from '@/components/CardRows';
import { useWideLayout, wide } from '@/lib/layout';
import { C, F, R } from '@/theme';

export default function TripsScreen() {
  const { session } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { columns } = useWideLayout();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTrips(await listTrips());
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const now = today();
  const upcoming = trips.filter((t) => !t.end_date || t.end_date >= now);
  const past = trips.filter((t) => t.end_date && t.end_date < now).reverse();
  const rows = toCardRows(
    [
      { key: 'upcoming', items: upcoming },
      { key: 'past', title: 'Past trips', items: past },
    ],
    columns,
    (t) => t.id,
  );

  const card = (t: Trip) => (
    <Pressable style={styles.card} onPress={() => router.push(`/trip/${t.id}`)}>
      <Text style={styles.name}>{t.name}</Text>
      <Text style={styles.meta}>
        {[t.place_label || t.destination, formatRange(t.start_date, t.end_date)].filter(Boolean).join(' · ')}
      </Text>
      {t.owner_id !== session?.user.id && <Text style={styles.shared}>Shared with you</Text>}
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        key={`cols-${columns}`}
        contentContainerStyle={{ ...wide, padding: 12, gap: 10, flexGrow: 1, paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        renderItem={({ item: r }) =>
          r.items ? <CardRow items={r.items} columns={columns} gap={10} render={card} /> : <Text style={styles.section}>{r.title}</Text>
        }
        ListEmptyComponent={
          loading ? undefined : (
            <Empty
              title={error ? "Couldn't load trips" : 'No trips yet'}
              note={error ?? 'Tap + to plan one. The app checks the weather and plans outfits and packing from your closet.'}
            />
          )
        }
      />
      <Fab onPress={() => router.push('/trip/edit')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  section: { fontFamily: F.semibold, fontSize: 16, marginTop: 12 },
  card: { flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: R.lg, padding: 16, gap: 4 },
  name: { fontSize: 22, fontFamily: F.display, color: C.ink },
  meta: { color: C.muted },
  shared: { color: C.accentText, fontSize: 13 },
});

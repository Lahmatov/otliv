import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { TideChart } from '../../components/TideChart';
import { Body, Card, CartoonButton, Pill, Title } from '../../components/ui';
import { useApp } from '../../lib/store';
import { dayStart, fetchTideForecast, fmtDay, fmtTime, heightAt, trendAt, type TideForecast } from '../../lib/tides';
import { colors, fonts } from '../../theme';

const DAY = 86_400_000;

export default function TidesScreen() {
  const { beach } = useApp();
  const { width } = useWindowDimensions();
  const [data, setData] = useState<TideForecast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dayIndex, setDayIndex] = useState(0);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchTideForecast(beach.lat, beach.lon));
      setNow(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [beach.lat, beach.lon]);

  useEffect(() => {
    setData(null);
    setDayIndex(0);
    load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const off = data?.utcOffsetSeconds ?? 0;
  const from = dayStart(now, off) + dayIndex * DAY;
  const to = from + DAY;

  const best = useMemo(() => {
    if (!data) return null;
    const upcoming = data.windows.filter((w) => w.end > now);
    if (!upcoming.length) return null;
    // Лучшее из ближайших трёх дней: низкая вода важнее, чем скорость
    const soon = upcoming.filter((w) => w.start < now + 3 * DAY);
    return [...(soon.length ? soon : upcoming)].sort((a, b) => b.score - a.score)[0];
  }, [data, now]);

  const h = data ? heightAt(data.points, now) : null;
  const trend = data ? trendAt(data.extremes, now) : null;
  const dayExtremes = data?.extremes.filter((e) => e.t >= from && e.t < to) ?? [];

  return (
    <ScrollView contentContainerStyle={styles.wrap} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
      <Card color={colors.sand}>
        <View style={styles.row}>
          <Text style={styles.beachEmoji}>{beach.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Title style={{ fontSize: 24 }}>{beach.name}</Title>
            <Body style={{ color: colors.muted }}>{beach.region}</Body>
          </View>
        </View>
        {beach.note ? <Body style={{ marginTop: 6 }}>💡 {beach.note}</Body> : null}
        <CartoonButton label="Другой пляж" emoji="🏖️" small color={colors.white} onPress={() => router.push('/beaches')} style={{ marginTop: 12 }} />
      </Card>

      {error ? (
        <Card color="#FFD6D1">
          <Body>😿 {error}</Body>
          <CartoonButton label="Ещё раз" emoji="🔄" small onPress={load} style={{ marginTop: 10 }} />
        </Card>
      ) : null}

      {data ? (
        <>
          <Card color={colors.white}>
            <View style={styles.row}>
              <Text style={{ fontSize: 44 }}>{trend === 'rising' ? '🌊' : '🏝️'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.big}>{trend === 'rising' ? 'Вода прибывает' : 'Вода уходит'}</Text>
                {h != null ? <Body>Сейчас {h >= 0 ? '+' : ''}{h.toFixed(2)} м от среднего уровня</Body> : null}
              </View>
            </View>
            {data.weakTides ? (
              <Body style={{ marginTop: 8 }}>🙈 Здесь приливы совсем маленькие (около {Math.round(data.range * 100)} см) — можно гулять в любое время!</Body>
            ) : (
              <Body style={{ marginTop: 8 }}>Размах прилива ≈ {data.range.toFixed(1)} м</Body>
            )}
          </Card>

          {best && !data.weakTides ? (
            <Card color={colors.sun}>
              <Text style={styles.big}>⭐ Лучшее время для охоты</Text>
              <Body style={{ fontFamily: fonts.bold, fontSize: 20, marginTop: 4 }}>
                {fmtDay(best.start, off)}, {fmtTime(best.start, off)}–{fmtTime(best.end, off)}
              </Body>
              <Body>Малая вода в {fmtTime(best.lowAt, off)} — откроются лужи с крабами и звёздами!</Body>
            </Card>
          ) : null}

          <Card>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <CartoonButton label="◀" small color={colors.white} disabled={dayIndex === 0} onPress={() => setDayIndex((d) => d - 1)} />
              <Text style={styles.big}>{dayIndex === 0 ? 'Сегодня' : fmtDay(from + 12 * 3600_000, off)}</Text>
              <CartoonButton label="▶" small color={colors.white} disabled={dayIndex >= 6} onPress={() => setDayIndex((d) => d + 1)} />
            </View>
            <TideChart
              points={data.points}
              extremes={data.extremes}
              windows={data.windows}
              daylight={data.daylight}
              from={from}
              to={to}
              now={now}
              utcOffsetSeconds={off}
              width={width - 32 - 32 - 6}
            />
            <View style={styles.legend}>
              <Pill text="☀️ день" color={colors.sandLight} />
              <Pill text="⭐ гулять" color={colors.sun} />
              <Pill text="● сейчас" color={colors.coral} />
            </View>
            {dayExtremes.map((e) => (
              <View key={e.t} style={styles.extremeRow}>
                <Text style={styles.extremeKind}>{e.kind === 'high' ? '🌊 Полная вода' : '🏖️ Малая вода'}</Text>
                <Text style={styles.extremeTime}>{fmtTime(e.t, off)}</Text>
                <Text style={styles.extremeH}>{e.h >= 0 ? '+' : ''}{e.h.toFixed(2)} м</Text>
              </View>
            ))}
          </Card>

          <Body style={styles.disclaimer}>
            Прогноз модели Open-Meteo, время по часовому поясу пляжа ({data.timezone}). Это для прогулок, а не для навигации — следи за водой и не уходи далеко от берега без взрослых!
          </Body>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 16, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  beachEmoji: { fontSize: 46 },
  big: { fontFamily: fonts.bold, fontSize: 20, color: colors.ink },
  legend: { flexDirection: 'row', gap: 8, marginVertical: 8, flexWrap: 'wrap' },
  extremeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderTopWidth: 2, borderTopColor: colors.skyLight },
  extremeKind: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.ink },
  extremeTime: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink, width: 64 },
  extremeH: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted, width: 70, textAlign: 'right' },
  disclaimer: { fontSize: 13, color: colors.muted, textAlign: 'center' },
});

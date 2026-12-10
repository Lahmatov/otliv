import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Mascot, type MascotMood } from '../../../components/Mascot';
import { TideChart } from '../../../components/TideChart';
import { TideRing } from '../../../components/TideRing';
import { Button, Card, Chip, Icon, Row, Screen, Section, Tape, Txt, softShadow, type IconName } from '../../../components/ui';
import { useI18n } from '../../../i18n/useI18n';
import { beachText } from '../../../lib/beaches';
import { dex, groupInfo, localizeSpecies, questGroup, speciesEmoji } from '../../../lib/creatures';
import { useApp } from '../../../lib/store';
import { dayStart, fetchTideForecast, heightAt, TideError, trendAt, type TideForecast } from '../../../lib/tides';
import { alpha, radius, spacing, useTheme } from '../../../theme';

const DAY = 86_400_000;

/** «2:10» — часы и минуты до события. */
function hm(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}
const HOUR = 3_600_000;

export default function TidesScreen() {
  const c = useTheme();
  const { t, lang, clock, day, num, duration } = useI18n();
  const { beach, catches } = useApp();
  const { width } = useWindowDimensions();
  const [data, setData] = useState<TideForecast | null>(null);
  const [error, setError] = useState<TideError['code'] | null>(null);
  const [loading, setLoading] = useState(false);
  const [dayIndex, setDayIndex] = useState(0);
  const [now, setNow] = useState(Date.now());
  const bt = beachText(beach, lang, t('beaches.my'));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchTideForecast(beach.lat, beach.lon));
      setNow(Date.now());
    } catch (e) {
      setError(e instanceof TideError ? e.code : 'network');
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
    const soon = upcoming.filter((w) => w.start < now + 3 * DAY);
    return [...(soon.length ? soon : upcoming)].sort((a, b) => b.score - a.score)[0] ?? null;
  }, [data, now]);

  const h = data ? heightAt(data.points, now) : null;
  const trend = data ? trendAt(data.extremes, now) : null;
  const next = data?.extremes.find((e) => e.t > now);
  const prev = data ? [...data.extremes].reverse().find((e) => e.t <= now) : undefined;
  const nextLow = data?.extremes.find((e) => e.t > now && e.kind === 'low');
  const inWindow = !!data?.windows.find((w) => w.start <= now && w.end >= now);
  const isDay = !!data?.daylight.find((d) => d.sunrise <= now && d.sunset >= now);
  const ringProgress = next && prev ? (now - prev.t) / Math.max(1, next.t - prev.t) : 0;

  // Настроение Отика: никогда не празднуем выход на прибывающей воде.
  const mood: MascotMood = !data ? 'idle' : !isDay ? 'sleepy' : inWindow ? 'happy' : trend === 'rising' && prev?.kind === 'low' && now - prev.t < 3 * HOUR ? 'warning' : 'idle';
  const status = !data ? '' : !isDay ? t('home.night') : inWindow ? t('home.goodNow') : mood === 'warning' ? t('home.comingBack') : t('home.waiting');

  const collectedKeys = new Set(catches.map((x) => x.speciesKey));
  const collectedDex = dex.filter((e) => collectedKeys.has(e.latin.toLowerCase())).length;
  const latest = catches[0] ? localizeSpecies(catches[0].species, lang) : null;
  const quest = questGroup(new Date(now), new Set(catches.map((x) => x.species.group)));
  const dayLabel = (i: number) => (i === 0 ? t('tides.today') : i === 1 ? t('tides.tomorrow') : day(dayStart(now, off) + i * DAY + 12 * HOUR, off));
  const tileW = (Math.min(width, 700) - spacing.l * 2 - spacing.m) / 2;

  return (
    <Screen refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
      {/* Герой: состояние воды, Отик и обратный отсчёт */}
      <View style={[styles.hero, { backgroundColor: c.heroTide }, softShadow(c, 5)]}>
        <Tape width={96} rotate={-6} style={{ top: -11, left: 18 }} />
        <Tape width={70} rotate={8} style={{ top: -9, right: 22 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, gap: spacing.s }}>
            <Mascot mood={mood} size={118} growth={collectedDex / Math.max(1, dex.length)} accessibilityLabel={t('mascot.a11y')} />
          </View>
          {data && nextLow ? (
            <TideRing
              progress={ringProgress}
              big={hm(nextLow.t - now)}
              caption={t('home.untilLow')}
              color={trend === 'rising' ? c.coral : c.tint}
            />
          ) : null}
        </View>
        {data ? (
          <View style={{ gap: spacing.xs, marginTop: spacing.m }}>
            <Txt variant="title2">{trend === 'rising' ? t('tides.rising') : t('tides.falling')}</Txt>
            <Txt color={c.secondaryLabel}>{status}</Txt>
            {next ? (
              <Txt variant="callout" color={c.secondaryLabel}>
                {t(next.kind === 'high' ? 'tides.nextHigh' : 'tides.nextLow', { time: clock(next.t, off) })} · {h != null ? t('tides.level', { h: num(h, 1, true) }) : ''}
              </Txt>
            ) : null}
          </View>
        ) : null}
      </View>

      <Button title={t('home.go')} variant="coral" icon={{ ios: 'camera.fill', android: 'photo_camera' }} onPress={() => router.navigate('/catch')} />

      {error ? (
        <Card style={{ gap: spacing.m }}>
          <View style={{ flexDirection: 'row', gap: spacing.m, alignItems: 'center' }}>
            <Icon name={{ ios: 'exclamationmark.triangle.fill', android: 'error' }} color={c.orange} />
            <Txt style={{ flex: 1 }}>{t(`error.${error}`)}</Txt>
          </View>
          <Button title={t('common.retry')} variant="tinted" compact onPress={load} style={{ alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      {/* Плитки 2×2 */}
      <View style={styles.grid}>
        <Tile width={tileW} color={c.tint} icon={{ ios: 'mappin.and.ellipse', android: 'location_on' }} title={t('tides.beach')} onPress={() => router.push('/beaches')}>
          <Txt variant="headline" numberOfLines={2}>
            {beach.emoji} {bt.name}
          </Txt>
          <Txt variant="caption" color={c.secondaryLabel} numberOfLines={1}>
            {bt.region}
          </Txt>
        </Tile>
        <Tile width={tileW} color={c.purple} icon={{ ios: 'square.grid.2x2.fill', android: 'grid_view' }} title={t('home.collection')} onPress={() => router.navigate('/album')}>
          <Txt variant="title2">{t('home.collection.value', { n: collectedDex, total: dex.length })}</Txt>
          <View style={[styles.progress, { backgroundColor: c.card, borderColor: c.ink }]}>
            <View style={{ height: '100%', width: `${(collectedDex / Math.max(1, dex.length)) * 100}%`, backgroundColor: c.purple, borderRightWidth: 1.5, borderColor: c.ink }} />
          </View>
        </Tile>
        <Tile
          width={tileW}
          color={c.coral}
          icon={{ ios: 'sparkles', android: 'auto_awesome' }}
          title={t('home.latest')}
          onPress={catches[0] ? () => router.push({ pathname: '/album/[id]', params: { id: catches[0].id } }) : undefined}
        >
          <Txt variant="headline" numberOfLines={2}>
            {latest ? `${speciesEmoji(latest)} ${catches[0].nickname || latest.name}` : t('home.latest.none')}
          </Txt>
        </Tile>
        <Tile width={tileW} color={c.sun} icon={{ ios: 'flag.fill', android: 'flag' }} title={t('home.quest')}>
          <Txt variant="headline" numberOfLines={3}>
            {groupInfo[quest].emoji} {t('home.quest.find', { group: t(`group.${quest}`) })}
          </Txt>
          <Txt variant="caption" color={c.secondaryLabel}>
            {t('home.quest.optional')}
          </Txt>
        </Tile>
      </View>
      {bt.note ? (
        <Txt variant="footnote" color={c.secondaryLabel} style={{ marginTop: -spacing.m, marginHorizontal: spacing.xs }}>
          💡 {bt.note}
        </Txt>
      ) : null}

      {data ? (
        <>
          {best && !data.weakTides ? (
            <Card style={{ backgroundColor: alpha(c.green, c.dark ? 0.18 : 0.12), gap: spacing.s }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
                <Icon name={{ ios: 'figure.walk', android: 'directions_walk' }} color={c.green} />
                <Txt variant="headline">{t('tides.best.title')}</Txt>
              </View>
              <Txt variant="title2">
                {day(best.start, off)}, {clock(best.start, off)}–{clock(best.end, off)}
              </Txt>
              <Txt color={c.secondaryLabel}>{t('tides.best.body', { time: clock(best.lowAt, off) })}</Txt>
            </Card>
          ) : null}
          {data.weakTides ? (
            <Card>
              <Txt>{t('tides.weak', { cm: Math.round(data.range * 100) })}</Txt>
            </Card>
          ) : null}

          <Card style={{ paddingHorizontal: 0, gap: spacing.m }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.s, paddingHorizontal: spacing.l }}>
              {Array.from({ length: 7 }, (_, i) => (
                <Chip key={i} label={dayLabel(i)} selected={i === dayIndex} onPress={() => setDayIndex(i)} />
              ))}
            </ScrollView>
            <View style={{ paddingHorizontal: spacing.l }}>
              <TideChart
                points={data.points}
                extremes={data.extremes}
                windows={data.windows}
                daylight={data.daylight}
                from={from}
                to={to}
                now={now}
                utcOffsetSeconds={off}
                width={Math.min(width, 700) - spacing.l * 4}
              />
              <View style={styles.legend}>
                <Legend color={c.day} border={c.yellow} label={t('tides.legend.day')} />
                <Legend color={c.walk} border={c.green} label={t('tides.legend.walk')} />
                <Legend color={c.red} label={t('tides.legend.now')} />
              </View>
            </View>
          </Card>

          <Section title={`${t('tides.events')} · ${dayLabel(dayIndex)}`} inset={spacing.l + 36 + spacing.m}>
            {data.extremes
              .filter((e) => e.t >= from && e.t < to)
              .map((e) => (
                <Row
                  key={e.t}
                  leading={
                    <Icon
                      name={e.kind === 'high' ? { ios: 'arrow.up.circle.fill', android: 'arrow_circle_up' } : { ios: 'arrow.down.circle.fill', android: 'arrow_circle_down' }}
                      color={e.kind === 'high' ? c.tint : c.coral}
                      size={36}
                    />
                  }
                  title={e.kind === 'high' ? t('tides.high') : t('tides.low')}
                  subtitle={`${e.kind === 'high' ? t('tides.high.hint') : t('tides.low.hint')} · ${num(e.h, 2, true)} ${t('unit.m')}`}
                  trailing={
                    <Txt variant="title3" style={{ fontVariant: ['tabular-nums'] }}>
                      {clock(e.t, off)}
                    </Txt>
                  }
                />
              ))}
          </Section>

          <Section title={t('tides.explain.title')} icon={{ ios: 'lightbulb.fill', android: 'lightbulb' }}>
            <Explain icon={{ ios: 'moon.stars.fill', android: 'nightlight' }} text={t('tides.explain.why')} />
            <Explain icon={{ ios: 'arrow.up.circle.fill', android: 'arrow_circle_up' }} text={t('tides.explain.high')} />
            <Explain icon={{ ios: 'arrow.down.circle.fill', android: 'arrow_circle_down' }} text={t('tides.explain.low')} />
            <Explain icon={{ ios: 'clock.fill', android: 'schedule' }} text={t('tides.explain.cycle')} />
          </Section>

          <Txt variant="footnote" color={c.secondaryLabel} style={{ textAlign: 'center', marginHorizontal: spacing.l }}>
            {t('tides.source', { tz: data.timezone })}
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}

function Tile({ width, color, icon, title, onPress, children }: { width: number; color: string; icon: IconName; title: string; onPress?: () => void; children: ReactNode }) {
  const c = useTheme();
  const body = (
    <View style={[styles.tile, { width, backgroundColor: c.card }, softShadow(c)]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
        <View style={[styles.tileIcon, { backgroundColor: alpha(color, 0.18) }]}>
          <Icon name={icon} size={18} color={color} />
        </View>
        <Txt variant="caption" color={c.secondaryLabel} style={{ flex: 1 }} numberOfLines={1}>
          {title}
        </Txt>
      </View>
      <View style={{ gap: spacing.xs, marginTop: spacing.s }}>{children}</View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => (pressed ? { transform: [{ scale: 0.97 }] } : null)}>
      {body}
    </Pressable>
  );
}

function Legend({ color, border, label }: { color: string; border?: string; label: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: color, borderWidth: border ? 1.5 : 0, borderColor: border }} />
      <Txt variant="caption" color={c.secondaryLabel}>
        {label}
      </Txt>
    </View>
  );
}

function Explain({ icon, text }: { icon: IconName; text: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.m, padding: spacing.l, alignItems: 'flex-start' }}>
      <Icon name={icon} size={24} color={c.tint} style={{ marginTop: 1 }} />
      <Txt variant="callout" style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderTopLeftRadius: 18, borderTopRightRadius: 8, borderBottomRightRadius: 20, borderBottomLeftRadius: 10, padding: spacing.l },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m },
  tile: { borderRadius: radius.l, padding: spacing.l, minHeight: 132 },
  tileIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  progress: { height: 12, borderRadius: 3, borderWidth: 1.5, overflow: 'hidden', marginTop: spacing.xs },
  legend: { flexDirection: 'row', gap: spacing.l, marginTop: spacing.s, flexWrap: 'wrap' },
});

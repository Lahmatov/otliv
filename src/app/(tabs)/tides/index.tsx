import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { TideChart } from '../../../components/TideChart';
import { Button, Card, Chip, Icon, Row, Screen, Section, Txt } from '../../../components/ui';
import { useI18n } from '../../../i18n/useI18n';
import { beachText } from '../../../lib/beaches';
import { useApp } from '../../../lib/store';
import { dayStart, fetchTideForecast, heightAt, TideError, trendAt, type TideForecast } from '../../../lib/tides';
import { alpha, radius, spacing, useTheme } from '../../../theme';

const DAY = 86_400_000;

export default function TidesScreen() {
  const c = useTheme();
  const { t, lang, clock, day, num, duration } = useI18n();
  const { beach } = useApp();
  const { width } = useWindowDimensions();
  const [data, setData] = useState<TideForecast | null>(null);
  const [error, setError] = useState<string | null>(null);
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
  const dayExtremes = data?.extremes.filter((e) => e.t >= from && e.t < to) ?? [];
  const dayLabel = (i: number) => (i === 0 ? t('tides.today') : i === 1 ? t('tides.tomorrow') : day(dayStart(now, off) + i * DAY + 12 * 3600_000, off));

  return (
    <Screen refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
      <Section footer={bt.note}>
        <Row
          leading={
            <View style={[styles.emoji, { backgroundColor: c.tintSoft }]}>
              <Txt style={{ fontSize: 22, lineHeight: 28 }}>{beach.emoji}</Txt>
            </View>
          }
          title={bt.name}
          subtitle={bt.region}
          value={t('tides.change')}
          chevron
          onPress={() => router.push('/beaches')}
          accessibilityLabel={`${t('tides.beach')}: ${bt.name}. ${t('tides.change')}`}
        />
      </Section>

      {error ? (
        <Card style={{ gap: spacing.m }}>
          <View style={{ flexDirection: 'row', gap: spacing.m, alignItems: 'center' }}>
            <Icon name={{ ios: 'exclamationmark.triangle.fill', android: 'error' }} color={c.orange} />
            <Txt style={{ flex: 1 }}>{t(`error.${error as TideError['code']}`)}</Txt>
          </View>
          <Button title={t('common.retry')} variant="tinted" compact onPress={load} style={{ alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      {data ? (
        <>
          <Card style={{ gap: spacing.m }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.m }}>
              <View style={[styles.circle, { backgroundColor: alpha(trend === 'rising' ? c.waterDeep : c.teal, 0.15) }]}>
                <Icon
                  name={trend === 'rising' ? { ios: 'arrow.up', android: 'arrow_upward' } : { ios: 'arrow.down', android: 'arrow_downward' }}
                  color={trend === 'rising' ? c.waterDeep : c.teal}
                  size={24}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="title3">{trend === 'rising' ? t('tides.rising') : t('tides.falling')}</Txt>
                {h != null ? (
                  <Txt variant="subheadline" color={c.secondaryLabel}>
                    {t('tides.level', { h: num(h, 2, true) })}
                  </Txt>
                ) : null}
              </View>
            </View>
            {next ? (
              <Txt>
                {t(next.kind === 'high' ? 'tides.nextHigh' : 'tides.nextLow', { time: clock(next.t, off) })}
                <Txt color={c.secondaryLabel}> · {t('tides.in', { dur: duration(next.t - now) })}</Txt>
              </Txt>
            ) : null}
            <Txt variant="footnote" color={c.secondaryLabel}>
              {data.weakTides ? t('tides.weak', { cm: Math.round(data.range * 100) }) : t('tides.range', { m: num(data.range, 1) })}
            </Txt>
          </Card>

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

          <Section title={`${t('tides.events')} · ${dayLabel(dayIndex)}`} inset={spacing.l + 32 + spacing.m}>
            {dayExtremes.map((e) => (
              <Row
                key={e.t}
                leading={
                  <Icon
                    name={e.kind === 'high' ? { ios: 'arrow.up.circle.fill', android: 'arrow_circle_up' } : { ios: 'arrow.down.circle.fill', android: 'arrow_circle_down' }}
                    color={e.kind === 'high' ? c.waterDeep : c.teal}
                    size={32}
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

          <Section title={t('tides.explain.title')}>
            <Explain icon={{ ios: 'moon.stars', android: 'nightlight' }} text={t('tides.explain.why')} />
            <Explain icon={{ ios: 'arrow.up.circle', android: 'arrow_circle_up' }} text={t('tides.explain.high')} />
            <Explain icon={{ ios: 'arrow.down.circle', android: 'arrow_circle_down' }} text={t('tides.explain.low')} />
            <Explain icon={{ ios: 'clock', android: 'schedule' }} text={t('tides.explain.cycle')} />
          </Section>

          <Txt variant="footnote" color={c.secondaryLabel} style={{ textAlign: 'center', marginHorizontal: spacing.l }}>
            {t('tides.source', { tz: data.timezone })}
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}

function Legend({ color, border, label }: { color: string; border?: string; label: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color, borderWidth: border ? 1 : 0, borderColor: border }} />
      <Txt variant="footnote" color={c.secondaryLabel}>
        {label}
      </Txt>
    </View>
  );
}

function Explain({ icon, text }: { icon: Parameters<typeof Icon>[0]['name']; text: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.m, padding: spacing.l, alignItems: 'flex-start' }}>
      <Icon name={icon} size={22} color={c.tint} style={{ marginTop: 1 }} />
      <Txt variant="subheadline" style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  emoji: { width: 40, height: 40, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', gap: spacing.l, marginTop: spacing.s, flexWrap: 'wrap' },
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beachClock, buildForecast, findExtremes, localIsoToEpoch, walkWindows } from './tides.ts';

const HOUR = 3600_000;
// Полусуточный прилив M2 (12.42 ч), амплитуда 1.5 м.
const M2 = 12.42 * HOUR;

function synth(hours: number) {
  const t0 = Date.UTC(2026, 5, 1, 0, 0);
  return Array.from({ length: hours }, (_, i) => {
    const t = t0 + i * HOUR;
    return { t, h: 1.5 * Math.cos((2 * Math.PI * (t - t0)) / M2) };
  });
}

test('находит полные и малые воды с точностью до ~10 минут', () => {
  const ex = findExtremes(synth(48));
  const lows = ex.filter((e) => e.kind === 'low');
  const highs = ex.filter((e) => e.kind === 'high');
  assert.ok(lows.length >= 3 && highs.length >= 3);
  const t0 = Date.UTC(2026, 5, 1);
  const expectedLow = t0 + M2 / 2;
  assert.ok(Math.abs(lows[0].t - expectedLow) < 10 * 60_000, 'время малой воды');
  assert.ok(Math.abs(lows[0].h + 1.5) < 0.05, 'высота малой воды');
  // Чередование high/low
  for (let i = 1; i < ex.length; i++) assert.notEqual(ex[i].kind, ex[i - 1].kind);
});

test('окна прогулки только в светлое время', () => {
  const pts = synth(48);
  const ex = findExtremes(pts);
  const t0 = Date.UTC(2026, 5, 1);
  const daylight = [{ sunrise: t0 + 4 * HOUR, sunset: t0 + 20 * HOUR }];
  const w = walkWindows(ex, daylight);
  assert.equal(w.length, 2); // малые воды ~06:13 и ~18:38 — обе днём, ~06:50 следующего дня — нет
  for (const x of w) {
    assert.ok(x.start >= daylight[0].sunrise && x.end <= daylight[0].sunset);
    assert.ok(x.score > 0.9);
  }
});

test('локальное время Open-Meteo переводится с учётом смещения', () => {
  const t = localIsoToEpoch('2026-06-01T12:00', 3 * 3600);
  assert.equal(new Date(t).toISOString(), '2026-06-01T09:00:00.000Z');
  assert.deepEqual(beachClock(t, 3 * 3600), { hours: 12, minutes: 0 });
});

test('слабые приливы помечаются', () => {
  const time = Array.from({ length: 48 }, (_, i) => `2026-06-0${1 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`);
  const f = buildForecast(
    {
      utc_offset_seconds: 0,
      timezone: 'GMT',
      hourly: { time, sea_level_height_msl: time.map((_, i) => 0.04 * Math.sin(i / 2)) },
    },
    { utc_offset_seconds: 0, daily: { sunrise: ['2026-06-01T05:00', '2026-06-02T05:00'], sunset: ['2026-06-01T21:00', '2026-06-02T21:00'] } },
  );
  assert.equal(f.weakTides, true);
});

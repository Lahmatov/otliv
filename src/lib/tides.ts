// Приливы и отливы: загрузка уровня моря (Open-Meteo Marine, без ключа),
// поиск полных/малых вод и подбор лучшего времени для прогулки.
// Чистые функции (без React Native), чтобы их можно было тестировать в Node.

export interface SeaLevelPoint {
  t: number; // epoch ms (UTC)
  h: number; // метры относительно среднего уровня моря
}

export interface TideExtreme {
  t: number;
  h: number;
  kind: 'high' | 'low';
}

export interface DaylightSpan {
  sunrise: number;
  sunset: number;
}

export interface WalkWindow {
  start: number;
  end: number;
  lowAt: number;
  lowHeight: number;
  /** 0..1 — насколько низкая вода относительно размаха (1 = лучший отлив). */
  score: number;
}

export interface TideForecast {
  points: SeaLevelPoint[];
  extremes: TideExtreme[];
  daylight: DaylightSpan[];
  windows: WalkWindow[];
  utcOffsetSeconds: number;
  timezone: string;
  /** Средний суточный размах, м. */
  range: number;
  /** На морях почти без приливов (Балтика, Чёрное) размах < 0.2 м. */
  weakTides: boolean;
}

const HOUR = 3600_000;

export type TideErrorCode = 'tides_http' | 'sun_http' | 'no_data' | 'bad_response' | 'bad_coords' | 'network';

/** Ошибка с кодом — текст подбирается на языке интерфейса (ключ `error.<code>`). */
export class TideError extends Error {
  code: TideErrorCode;
  constructor(code: TideErrorCode) {
    super(code);
    this.code = code;
  }
}

/** Время Open-Meteo с timezone=auto приходит как локальная строка без смещения. */
export function localIsoToEpoch(iso: string, utcOffsetSeconds: number): number {
  const withSeconds = iso.length === 16 ? `${iso}:00` : iso;
  return Date.parse(`${withSeconds}Z`) - utcOffsetSeconds * 1000;
}

export function findExtremes(points: SeaLevelPoint[], minGapMs = 2 * HOUR): TideExtreme[] {
  const out: TideExtreme[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1].h;
    const b = points[i].h;
    const c = points[i + 1].h;
    const isHigh = b >= a && b > c;
    const isLow = b <= a && b < c;
    if (!isHigh && !isLow) continue;
    // Параболическая интерполяция между часовыми точками — точнее время и высота.
    const denom = a - 2 * b + c;
    const offset = denom === 0 ? 0 : (0.5 * (a - c)) / denom; // в шагах, -0.5..0.5
    const step = points[i + 1].t - points[i].t;
    const t = points[i].t + offset * step;
    const h = b - 0.25 * (a - c) * offset;
    const kind = isHigh ? 'high' : 'low';
    const prev = out[out.length - 1];
    if (prev && prev.kind === kind && t - prev.t < minGapMs) {
      // Дребезг на плоской вершине — оставляем более выраженную точку.
      if ((kind === 'high' && h > prev.h) || (kind === 'low' && h < prev.h)) out[out.length - 1] = { t, h, kind };
      continue;
    }
    out.push({ t, h, kind });
  }
  return out;
}

export function meanRange(extremes: TideExtreme[]): number {
  const diffs: number[] = [];
  for (let i = 1; i < extremes.length; i++) {
    if (extremes[i].kind !== extremes[i - 1].kind) diffs.push(Math.abs(extremes[i].h - extremes[i - 1].h));
  }
  if (!diffs.length) return 0;
  return diffs.reduce((x, y) => x + y, 0) / diffs.length;
}

/**
 * Окна для прогулки: ±1.5 часа вокруг малой воды, только в светлое время.
 * Чем ниже вода относительно окружающих полных вод — тем выше score.
 */
export function walkWindows(
  extremes: TideExtreme[],
  daylight: DaylightSpan[],
  halfWidthMs = 1.5 * HOUR,
): WalkWindow[] {
  const highs = extremes.filter((e) => e.kind === 'high').map((e) => e.h);
  const lows = extremes.filter((e) => e.kind === 'low').map((e) => e.h);
  if (!highs.length || !lows.length) return [];
  const top = Math.max(...highs);
  const bottom = Math.min(...lows);
  const span = Math.max(1e-6, top - bottom);
  const out: WalkWindow[] = [];
  for (const e of extremes) {
    if (e.kind !== 'low') continue;
    const day = daylight.find((d) => e.t + halfWidthMs > d.sunrise && e.t - halfWidthMs < d.sunset);
    if (!day) continue;
    const start = Math.max(e.t - halfWidthMs, day.sunrise);
    const end = Math.min(e.t + halfWidthMs, day.sunset);
    if (end - start < 30 * 60_000) continue;
    out.push({ start, end, lowAt: e.t, lowHeight: e.h, score: (top - e.h) / span });
  }
  return out;
}

/** Высота воды в момент t (линейная интерполяция). */
export function heightAt(points: SeaLevelPoint[], t: number): number | null {
  if (!points.length || t < points[0].t || t > points[points.length - 1].t) return null;
  for (let i = 1; i < points.length; i++) {
    if (points[i].t >= t) {
      const p = points[i - 1];
      const q = points[i];
      const k = (t - p.t) / Math.max(1, q.t - p.t);
      return p.h + (q.h - p.h) * k;
    }
  }
  return null;
}

/** Вода сейчас прибывает или убывает. */
export function trendAt(extremes: TideExtreme[], t: number): 'rising' | 'falling' | null {
  const next = extremes.find((e) => e.t > t);
  if (!next) return null;
  return next.kind === 'high' ? 'rising' : 'falling';
}

interface MarineResponse {
  utc_offset_seconds: number;
  timezone: string;
  hourly: { time: string[]; sea_level_height_msl: (number | null)[] };
}

interface ForecastResponse {
  utc_offset_seconds: number;
  daily: { sunrise: string[]; sunset: string[] };
}

export async function fetchTideForecast(lat: number, lon: number, days = 7): Promise<TideForecast> {
  // ~1 км точности хватает для прогноза; точное место ребёнка наружу не уходит.
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new TideError('bad_coords');
  const q = `latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&timezone=auto&forecast_days=${Math.max(1, Math.min(16, Math.round(days)))}`;
  let marineRes: Response;
  let sunRes: Response;
  try {
    [marineRes, sunRes] = await Promise.all([
      fetch(`https://marine-api.open-meteo.com/v1/marine?${q}&hourly=sea_level_height_msl&cell_selection=sea`),
      fetch(`https://api.open-meteo.com/v1/forecast?${q}&daily=sunrise,sunset`),
    ]);
  } catch {
    throw new TideError('network');
  }
  if (!marineRes.ok) throw new TideError('tides_http');
  if (!sunRes.ok) throw new TideError('sun_http');
  const marine = (await marineRes.json()) as MarineResponse;
  const sun = (await sunRes.json()) as ForecastResponse;
  return buildForecast(marine, sun);
}

export function buildForecast(marine: MarineResponse, sun: ForecastResponse): TideForecast {
  if (!marine?.hourly?.time || !sun?.daily?.sunrise) throw new TideError('bad_response');
  const off = marine.utc_offset_seconds;
  const points: SeaLevelPoint[] = [];
  marine.hourly.time.forEach((iso, i) => {
    const h = marine.hourly.sea_level_height_msl[i];
    if (typeof h === 'number') points.push({ t: localIsoToEpoch(iso, off), h });
  });
  if (points.length < 3) throw new TideError('no_data');
  const daylight = sun.daily.sunrise.map((sr, i) => ({
    sunrise: localIsoToEpoch(sr, sun.utc_offset_seconds),
    sunset: localIsoToEpoch(sun.daily.sunset[i], sun.utc_offset_seconds),
  }));
  const extremes = findExtremes(points);
  const range = meanRange(extremes);
  return {
    points,
    extremes,
    daylight,
    windows: walkWindows(extremes, daylight),
    utcOffsetSeconds: off,
    timezone: marine.timezone,
    range,
    weakTides: range < 0.2,
  };
}

// --- время пляжа (а не телефона) ---

/** Часы и минуты момента t во времени пляжа. */
export function beachClock(t: number, off: number): { hours: number; minutes: number } {
  const d = new Date(t + off * 1000);
  return { hours: d.getUTCHours(), minutes: d.getUTCMinutes() };
}

/** День недели (0 = вс), число и месяц (0..11) момента t во времени пляжа. */
export function beachDate(t: number, off: number): { weekday: number; day: number; month: number } {
  const d = new Date(t + off * 1000);
  return { weekday: d.getUTCDay(), day: d.getUTCDate(), month: d.getUTCMonth() };
}

/** Полночь (по времени пляжа), к которой относится момент t. */
export function dayStart(t: number, off: number): number {
  const DAY = 86_400_000;
  return Math.floor((t + off * 1000) / DAY) * DAY - off * 1000;
}

import { useMemo } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import { useI18n } from '../i18n/useI18n';
import type { DaylightSpan, SeaLevelPoint, TideExtreme, WalkWindow } from '../lib/tides';
import { useTheme } from '../theme';

// На вебе у SVG-текста по умолчанию шрифт с засечками — задаём системный.
const FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, Roboto, sans-serif' : undefined;

interface Props {
  points: SeaLevelPoint[];
  extremes: TideExtreme[];
  windows: WalkWindow[];
  daylight: DaylightSpan[];
  from: number;
  to: number;
  now: number;
  utcOffsetSeconds: number;
  width: number;
  height?: number;
}

/** График уровня воды за сутки: ночь приглушена, окна для прогулки подсвечены зелёным. */
export function TideChart({ points, extremes, windows, daylight, from, to, now, utcOffsetSeconds, width, height = 190 }: Props) {
  const c = useTheme();
  const { t, clock } = useI18n();
  const pad = { l: 4, r: 4, t: 24, b: 40 };
  const W = width - pad.l - pad.r;
  const H = height - pad.t - pad.b;

  const { path, area, x, y } = useMemo(() => {
    const pts = points.filter((p) => p.t >= from - 3600_000 && p.t <= to + 3600_000);
    const hs = pts.map((p) => p.h);
    const min = Math.min(...hs, 0) - 0.1;
    const max = Math.max(...hs, 0) + 0.1;
    const x = (tt: number) => pad.l + ((tt - from) / (to - from)) * W;
    const y = (h: number) => pad.t + (1 - (h - min) / (max - min)) * H;
    // Сглаженная кривая (Catmull-Rom → Безье)
    let d = '';
    pts.forEach((p, i) => {
      if (i === 0) {
        d = `M${x(p.t)},${y(p.h)}`;
        return;
      }
      const p0 = pts[Math.max(0, i - 2)];
      const p1 = pts[i - 1];
      const p3 = pts[Math.min(pts.length - 1, i + 1)];
      const c1x = x(p1.t) + (x(p.t) - x(p0.t)) / 6;
      const c1y = y(p1.h) + (y(p.h) - y(p0.h)) / 6;
      const c2x = x(p.t) - (x(p3.t) - x(p1.t)) / 6;
      const c2y = y(p.h) - (y(p3.h) - y(p1.h)) / 6;
      d += ` C${c1x},${c1y} ${c2x},${c2y} ${x(p.t)},${y(p.h)}`;
    });
    const last = pts[pts.length - 1];
    const first = pts[0];
    const area = pts.length ? `${d} L${x(last.t)},${pad.t + H} L${x(first.t)},${pad.t + H} Z` : '';
    return { path: d, area, x, y };
  }, [points, from, to, W, H, pad.l, pad.t]);

  const clampX = (tt: number) => Math.max(pad.l, Math.min(pad.l + W, x(tt)));
  const labelX = (tt: number) => Math.max(pad.l + 30, Math.min(pad.l + W - 30, x(tt)));

  return (
    <View accessible accessibilityLabel={t('tides.chart.a11y')}>
      <Svg width={width} height={height}>
        <Defs>
          {/* Вода — штриховкой, как на гравюре в старом атласе, а не градиентом. */}
          <Pattern id="water" patternUnits="userSpaceOnUse" width={7} height={7} patternTransform="rotate(45)">
            <Rect width={7} height={7} fill={c.water} />
            <Line x1={0} y1={0} x2={0} y2={7} stroke={c.waterDeep} strokeWidth={1.6} strokeOpacity={0.45} />
          </Pattern>
          <ClipPath id="plot">
            <Rect x={pad.l} y={pad.t - 4} width={W} height={H + 4} rx={4} />
          </ClipPath>
        </Defs>
        <G clipPath="url(#plot)">
          <Rect x={pad.l} y={pad.t - 4} width={W} height={H + 4} fill={c.night} />
          {daylight.map((d) =>
            d.sunset < from || d.sunrise > to ? null : (
              <Rect key={d.sunrise} x={clampX(d.sunrise)} y={pad.t - 4} width={clampX(d.sunset) - clampX(d.sunrise)} height={H + 4} fill={c.day} />
            ),
          )}
          {windows.map((w) =>
            w.end < from || w.start > to ? null : (
              <Rect key={w.start} x={clampX(w.start)} y={pad.t - 4} width={clampX(w.end) - clampX(w.start)} height={H + 4} fill={c.walk} />
            ),
          )}
          <Path d={area} fill="url(#water)" />
          <Path d={path} stroke={c.ink} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
        </G>
        <Rect x={pad.l} y={pad.t - 4} width={W} height={H + 4} rx={4} fill="none" stroke={c.ink} strokeWidth={1.5} />
        {extremes
          .filter((e) => e.t >= from && e.t <= to)
          .map((e) => (
            <G key={e.t}>
              <Circle cx={x(e.t)} cy={y(e.h)} r={4} fill={c.card} stroke={c.ink} strokeWidth={2} />
              <SvgText
                x={labelX(e.t)}
                y={e.kind === 'high' ? y(e.h) - 10 : pad.t + H + 16}
                fontSize={12}
                fontFamily={FONT}
                fontWeight="600"
                fill={c.label}
                textAnchor="middle"
              >
                {clock(e.t, utcOffsetSeconds)}
              </SvgText>
            </G>
          ))}
        {now >= from && now <= to && (
          <>
            <Line x1={x(now)} x2={x(now)} y1={pad.t - 4} y2={pad.t + H} stroke={c.red} strokeWidth={2} strokeDasharray="4 3" />
            <Circle cx={x(now)} cy={pad.t - 4} r={5} fill={c.red} />
          </>
        )}
        {[0, 6, 12, 18].map((hh) => {
          const tt = from + hh * 3600_000;
          return (
            <SvgText key={hh} x={x(tt) + 2} y={height - 4} fontSize={11} fontFamily={FONT} fill={c.secondaryLabel}>
              {clock(tt, utcOffsetSeconds)}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Line, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { fmtTime, type DaylightSpan, type SeaLevelPoint, type TideExtreme, type WalkWindow } from '../lib/tides';
import { colors, fonts } from '../theme';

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

/** Волнистый график уровня воды за сутки: ночь затемнена, окна прогулки подсвечены. */
export function TideChart({ points, extremes, windows, daylight, from, to, now, utcOffsetSeconds, width, height = 200 }: Props) {
  const pad = { l: 8, r: 8, t: 26, b: 46 };
  const W = width - pad.l - pad.r;
  const H = height - pad.t - pad.b;

  const { path, area, x, y } = useMemo(() => {
    const pts = points.filter((p) => p.t >= from - 3600_000 && p.t <= to + 3600_000);
    const hs = pts.map((p) => p.h);
    const min = Math.min(...hs, 0) - 0.1;
    const max = Math.max(...hs, 0) + 0.1;
    const x = (t: number) => pad.l + ((t - from) / (to - from)) * W;
    const y = (h: number) => pad.t + (1 - (h - min) / (max - min)) * H;
    // Сглаженная кривая (Catmull-Rom → Безье)
    let d = '';
    pts.forEach((p, i) => {
      const px = x(p.t);
      const py = y(p.h);
      if (i === 0) {
        d = `M${px},${py}`;
        return;
      }
      const p0 = pts[Math.max(0, i - 2)];
      const p1 = pts[i - 1];
      const p3 = pts[Math.min(pts.length - 1, i + 1)];
      const c1x = x(p1.t) + (x(p.t) - x(p0.t)) / 6;
      const c1y = y(p1.h) + (y(p.h) - y(p0.h)) / 6;
      const c2x = x(p.t) - (x(p3.t) - x(p1.t)) / 6;
      const c2y = y(p.h) - (y(p3.h) - y(p1.h)) / 6;
      d += ` C${c1x},${c1y} ${c2x},${c2y} ${px},${py}`;
    });
    const last = pts[pts.length - 1];
    const first = pts[0];
    const area = pts.length ? `${d} L${x(last.t)},${pad.t + H} L${x(first.t)},${pad.t + H} Z` : '';
    return { path: d, area, x, y };
  }, [points, from, to, W, H, pad.l, pad.t]);

  const clampX = (t: number) => Math.max(pad.l, Math.min(pad.l + W, x(t)));

  return (
    <View accessible accessibilityLabel="График уровня воды за день">
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="water" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.sea} stopOpacity="0.95" />
            <Stop offset="1" stopColor={colors.seaDeep} stopOpacity="0.95" />
          </LinearGradient>
          <ClipPath id="plot">
            <Rect x={pad.l} y={pad.t - 4} width={W} height={H + 4} rx={14} />
          </ClipPath>
        </Defs>
        {/* ночь */}
        <Rect x={pad.l} y={pad.t} width={W} height={H} fill="#3D5A80" opacity={0.25} rx={14} />
        {daylight.map((d) =>
          d.sunset < from || d.sunrise > to ? null : (
            <Rect
              key={d.sunrise}
              x={clampX(d.sunrise)}
              y={pad.t}
              width={clampX(d.sunset) - clampX(d.sunrise)}
              height={H}
              fill={colors.sandLight}
            />
          ),
        )}
        {/* лучшие окна */}
        {windows.map((w) =>
          w.end < from || w.start > to ? null : (
            <Rect key={w.start} x={clampX(w.start)} y={pad.t} width={clampX(w.end) - clampX(w.start)} height={H} fill={colors.sun} opacity={0.6} />
          ),
        )}
        <G clipPath="url(#plot)">
          <Path d={area} fill="url(#water)" />
          <Path d={path} stroke={colors.ink} strokeWidth={3} fill="none" />
        </G>
        {extremes
          .filter((e) => e.t >= from && e.t <= to)
          .map((e) => (
            <SvgText
              key={e.t}
              x={Math.max(pad.l + 34, Math.min(pad.l + W - 34, x(e.t)))}
              y={e.kind === 'high' ? y(e.h) - 10 : pad.t + H + 18}
              fontSize={13}
              fontFamily={fonts.bold}
              fill={colors.ink}
              textAnchor="middle"
            >
              {`${e.kind === 'high' ? '▲' : '▼'} ${fmtTime(e.t, utcOffsetSeconds)}`}
            </SvgText>
          ))}
        {now >= from && now <= to && (
          <>
            <Line x1={x(now)} x2={x(now)} y1={pad.t - 6} y2={pad.t + H} stroke={colors.coral} strokeWidth={3} strokeDasharray="6 5" />
            <Circle cx={x(now)} cy={pad.t - 10} r={7} fill={colors.coral} stroke={colors.ink} strokeWidth={2} />
          </>
        )}
        {[0, 6, 12, 18].map((hh) => {
          const t = from + hh * 3600_000;
          return (
            <SvgText key={hh} x={x(t) + 2} y={height - 6} fontSize={12} fontFamily={fonts.medium} fill={colors.muted}>
              {`${String(hh).padStart(2, '0')}:00`}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

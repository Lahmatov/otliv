import Svg, { Circle } from 'react-native-svg';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { Txt } from './ui';

/** Кольцо обратного отсчёта до следующего пика (progress 0..1) с крупным временем в центре. */
export function TideRing({ progress, big, caption, size = 150, color }: { progress: number; big: string; caption: string; size?: number; color?: string }) {
  const c = useTheme();
  const stroke = 14;
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={`${big} ${caption}`}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.fill} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? c.tint}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={len * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Txt variant="title1" style={{ fontVariant: ['tabular-nums'] }}>
        {big}
      </Txt>
      <Txt variant="caption" style={{ textAlign: 'center', maxWidth: size - 40 }}>
        {caption}
      </Txt>
    </View>
  );
}

import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import { useReducedMotion } from '../theme';

export type MascotMood = 'idle' | 'curious' | 'happy' | 'unsure' | 'warning' | 'sleepy';

interface Props {
  mood?: MascotMood;
  size?: number;
  /** 0..1 — прогресс коллекции: раковина растёт и становится ярче. */
  growth?: number;
  accessibilityLabel?: string;
}

const BODY = '#FF6B5A';
const BODY_DARK = '#D94B3B';
const INK = '#0B2A3A';

/**
 * Отик — рак-отшельник, компаньон ребёнка. Реагирует на происходящее,
 * но никогда не стыдит и не выпрашивает внимания (см. бриф по трендам).
 */
export function Mascot({ mood = 'idle', size = 120, growth = 0, accessibilityLabel }: Props) {
  const reduced = useReducedMotion();
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      bob.setValue(0);
      return;
    }
    const amp = mood === 'happy' ? 1 : mood === 'sleepy' ? 0.3 : 0.5;
    const dur = mood === 'happy' ? 380 : mood === 'sleepy' ? 2200 : 1400;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: amp, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [mood, reduced, bob]);

  const g = Math.max(0, Math.min(1, growth));
  const shellR = 30 + g * 8;
  const shellColor = g > 0.66 ? '#FFB020' : g > 0.33 ? '#F6A55E' : '#F4C58E';
  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.06] });

  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY }] }} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} accessibilityRole="image">
      <Svg width={size} height={size} viewBox="0 0 120 120">
        {/* тень */}
        <Ellipse cx={60} cy={112} rx={34} ry={5} fill={INK} opacity={0.12} />
        {/* раковина */}
        <G>
          <Circle cx={74} cy={62} r={shellR} fill={shellColor} stroke={INK} strokeWidth={3} />
          <Path
            d={`M74 62 m-${shellR * 0.15} 0 a${shellR * 0.15} ${shellR * 0.15} 0 1 1 ${shellR * 0.3} 0 a${shellR * 0.33} ${shellR * 0.33} 0 1 1 -${shellR * 0.62} 0 a${shellR * 0.55} ${shellR * 0.55} 0 1 1 ${shellR * 1.08} 0`}
            fill="none"
            stroke={INK}
            strokeWidth={2.5}
            strokeLinecap="round"
            opacity={0.55}
          />
          <Circle cx={74 - shellR * 0.45} cy={62 - shellR * 0.55} r={4} fill="#FFFFFF" opacity={0.7} />
        </G>
        {/* ножки */}
        {[38, 48, 58].map((x) => (
          <Path key={x} d={`M${x} 96 q-4 8 -9 10`} stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
        ))}
        {/* тело */}
        <Ellipse cx={46} cy={84} rx={26} ry={18} fill={BODY} stroke={INK} strokeWidth={3} />
        <Ellipse cx={40} cy={80} rx={10} ry={5} fill="#FFFFFF" opacity={0.25} />
        {/* клешни */}
        <G>
          <Path d={mood === 'warning' ? 'M22 78 q-10 -16 -6 -30' : 'M22 86 q-10 -2 -14 -10'} stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Path
            d={mood === 'warning' ? 'M16 48 c-8 -2 -10 -12 -2 -14 c4 4 6 4 10 2 c2 6 -2 12 -8 12 z' : 'M8 76 c-8 -2 -8 -12 0 -13 c3 4 6 4 9 2 c2 6 -3 11 -9 11 z'}
            fill={BODY}
            stroke={INK}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Path d="M70 88 q8 2 12 -4" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Path d="M82 84 c6 -6 14 -2 12 5 c-4 0 -6 2 -6 5 c-6 0 -9 -5 -6 -10 z" fill={BODY} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        </G>
        {/* глаза на стебельках */}
        <Path d="M38 68 L34 48" stroke={BODY_DARK} strokeWidth={4} strokeLinecap="round" />
        <Path d="M54 68 L58 48" stroke={BODY_DARK} strokeWidth={4} strokeLinecap="round" />
        <Eyes mood={mood} />
        {/* рот */}
        <Mouth mood={mood} />
        {/* щёчки */}
        <Circle cx={30} cy={86} r={4} fill="#FFB3A7" opacity={mood === 'sleepy' ? 0.3 : 0.8} />
        <Circle cx={62} cy={86} r={4} fill="#FFB3A7" opacity={mood === 'sleepy' ? 0.3 : 0.8} />
        {/* эффекты */}
        {mood === 'happy' ? (
          <G fill="#FFC93C" stroke={INK} strokeWidth={1.5}>
            <Path d="M18 30 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z" />
            <Path d="M96 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" />
          </G>
        ) : null}
        {mood === 'curious' ? (
          <SvgText x={92} y={30} fontSize={24} fontWeight="900" fill="#0E7C86">
            ?
          </SvgText>
        ) : null}
        {mood === 'sleepy' ? (
          <SvgText x={90} y={28} fontSize={16} fontWeight="900" fill="#5E8692">
            z z
          </SvgText>
        ) : null}
        {mood === 'warning' ? (
          <G>
            <Path d="M98 18 l10 18 h-20 z" fill="#FFC93C" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
            <Path d="M98 25 v5" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
            <Circle cx={98} cy={33} r={1.4} fill={INK} />
          </G>
        ) : null}
      </Svg>
    </Animated.View>
  );
}

function Eyes({ mood }: { mood: MascotMood }) {
  const eye = (cx: number, cy: number, px: number, py: number) => (
    <G key={cx}>
      <Circle cx={cx} cy={cy} r={8} fill="#FFFFFF" stroke={INK} strokeWidth={3} />
      <Circle cx={cx + px} cy={cy + py} r={3.6} fill={INK} />
      <Circle cx={cx + px + 1.4} cy={cy + py - 1.4} r={1.2} fill="#FFFFFF" />
    </G>
  );
  switch (mood) {
    case 'happy':
      return (
        <G stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round">
          <Path d="M27 46 q7 -8 14 0" />
          <Path d="M51 46 q7 -8 14 0" />
        </G>
      );
    case 'sleepy':
      return (
        <G stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round">
          <Path d="M27 46 q7 5 14 0" />
          <Path d="M51 46 q7 5 14 0" />
        </G>
      );
    case 'curious':
      return <>{[eye(34, 44, 2.5, -2.5), eye(58, 44, 2.5, -2.5)]}</>;
    case 'unsure':
      return (
        <>
          {eye(34, 44, -1, 1)}
          {eye(58, 44, -1, 1)}
          <Path d="M50 31 l14 4" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        </>
      );
    case 'warning':
      return (
        <>
          {eye(34, 44, 0, 0)}
          {eye(58, 44, 0, 0)}
          <Path d="M27 32 l12 3 M65 32 l-12 3" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        </>
      );
    default:
      return <>{[eye(34, 44, 1, 0.5), eye(58, 44, 1, 0.5)]}</>;
  }
}

function Mouth({ mood }: { mood: MascotMood }) {
  const common = { stroke: INK, strokeWidth: 3, strokeLinecap: 'round' as const };
  switch (mood) {
    case 'happy':
      return <Path d="M37 86 q9 12 18 0 z" fill={INK} {...common} strokeLinejoin="round" />;
    case 'curious':
      return <Circle cx={46} cy={88} r={3.5} fill={INK} />;
    case 'unsure':
      return <Path d="M38 89 q4 -4 8 0 t8 0" fill="none" {...common} />;
    case 'warning':
      return <Path d="M39 89 h14" fill="none" {...common} />;
    case 'sleepy':
      return <Path d="M42 89 q4 3 8 0" fill="none" {...common} />;
    default:
      return <Path d="M38 86 q8 8 16 0" fill="none" {...common} />;
  }
}

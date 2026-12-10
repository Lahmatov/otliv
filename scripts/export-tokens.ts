// Экспорт токенов в формат W3C Design Tokens (DTCG) → design-tokens.json.
// Запуск: npm run tokens. Файл подключается в Figma через плагин Tokens Studio или Style Dictionary.
import { writeFileSync } from 'node:fs';
import { fontFamily, motion, primitives, radius, rarity, semantic, spacing, touch, typeScale } from '../src/tokens.ts';

type Tok = { $type: string; $value: unknown; $description?: string };
const color = (v: string, d?: string): Tok => ({ $type: 'color', $value: v, ...(d ? { $description: d } : {}) });
const dim = (v: number): Tok => ({ $type: 'dimension', $value: `${v}px` });

const prim: Record<string, unknown> = {};
for (const [name, scale] of Object.entries(primitives)) {
  prim[name] = typeof scale === 'string' ? color(scale) : Object.fromEntries(Object.entries(scale).map(([k, v]) => [k, color(v)]));
}

const sem = (mode: 'light' | 'dark') =>
  Object.fromEntries(Object.entries(semantic[mode]).filter(([k]) => k !== 'dark').map(([k, v]) => [k, color(String(v))]));

const out = {
  $description: 'Otliv design tokens — generated from src/tokens.ts, do not edit by hand',
  primitive: { color: prim },
  semantic: { light: sem('light'), dark: sem('dark') },
  rarity: Object.fromEntries(Object.entries(rarity).map(([k, v]) => [k, color(v)])),
  spacing: Object.fromEntries(Object.entries(spacing).map(([k, v]) => [k, dim(v)])),
  radius: Object.fromEntries(Object.entries(radius).map(([k, v]) => [k, dim(v)])),
  touch: Object.fromEntries(Object.entries(touch).map(([k, v]) => [k, dim(v)])),
  typography: Object.fromEntries(
    Object.entries(typeScale).map(([k, v]) => [k, { $type: 'typography', $value: { fontFamily: v.fontFamily, fontSize: `${v.fontSize}px`, lineHeight: `${v.lineHeight}px` } }]),
  ),
  fontFamily: Object.fromEntries(Object.entries(fontFamily).map(([k, v]) => [k, { $type: 'fontFamily', $value: v }])),
  motion: {
    spring: { $type: 'other', $value: motion.spring },
    press: { $type: 'duration', $value: `${motion.pressMs}ms` },
    screen: { $type: 'duration', $value: `${motion.screenMs}ms` },
    revealFlip: { $type: 'duration', $value: `${motion.revealFlipMs}ms` },
  },
};

writeFileSync('design-tokens.json', JSON.stringify(out, null, 2) + '\n');
console.log('design-tokens.json written');

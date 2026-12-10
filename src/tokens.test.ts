import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buttonTokens, contrast, flatten, primitives, rarityText, semantic } from './tokens.ts';

// WCAG 2.2 AA: обычный текст ≥ 4.5:1, крупный текст и значимые иконки/графика ≥ 3:1.
const AA = 4.5;
const AA_LARGE = 3;

for (const mode of ['light', 'dark'] as const) {
  const c = semantic[mode];
  const surfaces = { bg: c.bg, card: c.card, cardInset: c.cardInset };

  test(`${mode}: основной и вторичный текст на всех поверхностях ≥ 4.5`, () => {
    for (const [name, s] of Object.entries(surfaces)) {
      for (const fg of ['label', 'secondaryLabel', 'tint', 'red'] as const) {
        const r = contrast(c[fg], s);
        assert.ok(r >= AA, `${fg} на ${name}: ${r.toFixed(2)}`);
      }
    }
  });

  test(`${mode}: декоративный текст и иконки ≥ 3`, () => {
    for (const fg of ['tertiaryLabel', 'green', 'orange', 'purple', 'teal', 'waterDeep'] as const) {
      const r = contrast(c[fg], c.card);
      assert.ok(r >= AA_LARGE, `${fg} на card: ${r.toFixed(2)}`);
    }
  });

  test(`${mode}: текст на кнопках всех вариантов ≥ 4.5`, () => {
    for (const [variant, t] of Object.entries(buttonTokens(c))) {
      const bg = t.bg === 'transparent' ? c.card : flatten(t.bg, c.card);
      const r = contrast(t.fg, bg);
      assert.ok(r >= AA, `кнопка ${variant}: ${r.toFixed(2)}`);
    }
  });

  test(`${mode}: текст редкости на карточке ≥ 4.5`, () => {
    for (const [lvl, col] of Object.entries(rarityText[mode])) {
      const r = contrast(col, c.card);
      assert.ok(r >= AA, `редкость ${lvl}: ${r.toFixed(2)}`);
    }
  });
}

test('тёмный текст на коралловых и солнечных заливках', () => {
  for (const bg of [primitives.clay[500], primitives.ochre[500], primitives.clay[300], primitives.ochre[300]]) {
    assert.ok(contrast(primitives.ink[900], bg) >= AA, bg);
  }
});

test('экраны используют токены, а не захардкоженные hex-цвета', async () => {
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const full = join(dir, f);
      return statSync(full).isDirectory() ? walk(full) : full.endsWith('.tsx') ? [full] : [];
    });
  const offenders = walk('src/app').filter((f) => /['"]#[0-9a-fA-F]{6}['"]/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(offenders, []);
});

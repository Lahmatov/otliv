// Живая витрина дизайн-системы (только для разработки): токены, контраст, типографика, компоненты.
// Открывается из Настроек в dev-сборке; в релизе перенаправляет на главный экран.
import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';
import { CollectibleCard } from '../components/CollectibleCard';
import { Mascot, type MascotMood } from '../components/Mascot';
import { ConfidenceMeter } from '../components/Reveal';
import { Button, Card, Chip, Screen, StatBar, Txt } from '../components/ui';
import { dex, speciesFromDex } from '../lib/creatures';
import { radius, spacing, type, useTheme } from '../theme';
import { contrast, flatten, primitives, type Semantic } from '../tokens';

const MOODS: MascotMood[] = ['idle', 'curious', 'happy', 'unsure', 'warning', 'sleepy'];
const TEXT_TOKENS: (keyof Semantic)[] = ['label', 'secondaryLabel', 'tertiaryLabel', 'tint', 'red', 'green', 'orange', 'purple'];

export default function DesignShowcase() {
  const c = useTheme();
  if (!__DEV__) return <Redirect href="/tides" />;
  const sample = ([1, 2, 3, 4, 5] as const).map((r) => dex.find((e) => e.rarity === r)).filter(Boolean);

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Design system', headerLargeTitleEnabled: false }} />

      <Txt variant="title2">Semantic colors · contrast on card</Txt>
      <Card style={{ gap: spacing.s }}>
        {TEXT_TOKENS.map((k) => {
          const fg = String(c[k]);
          const r = contrast(flatten(fg, c.card), c.card);
          return (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.m }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: fg }} />
              <Txt style={{ flex: 1 }} color={fg}>
                {k}
              </Txt>
              <Txt variant="label" color={r >= 4.5 ? c.green : r >= 3 ? c.orange : c.red}>
                {r.toFixed(1)}:1 {r >= 4.5 ? 'AA' : r >= 3 ? 'AA large' : '✗'}
              </Txt>
            </View>
          );
        })}
      </Card>

      <Txt variant="title2">Primitives</Txt>
      <Card style={{ gap: spacing.s }}>
        {(['paper', 'ink', 'sea', 'clay', 'ochre'] as const).map((name) => (
          <View key={name} style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
            <Txt variant="caption" style={{ width: 44 }}>
              {name}
            </Txt>
            {Object.entries(primitives[name]).map(([k, v]) => (
              <View key={k} style={{ flex: 1, height: 28, borderRadius: 6, backgroundColor: v }} accessibilityLabel={`${name} ${k}`} />
            ))}
          </View>
        ))}
      </Card>

      <Txt variant="title2">Type scale</Txt>
      <Card style={{ gap: spacing.xs }}>
        {(Object.keys(type) as (keyof typeof type)[]).map((k) => (
          <Txt key={k} variant={k} numberOfLines={1}>
            {k} · {type[k].fontSize}
          </Txt>
        ))}
      </Card>

      <Txt variant="title2">Buttons</Txt>
      <Card style={{ gap: spacing.m }}>
        {(['filled', 'coral', 'sun', 'tinted', 'plain', 'destructive'] as const).map((v) => (
          <Button key={v} title={v} variant={v} onPress={() => {}} />
        ))}
        <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' }}>
          <Button title="compact" compact onPress={() => {}} />
          <Button title="loading" compact loading onPress={() => {}} />
          <Button title="disabled" compact disabled onPress={() => {}} />
          <Button title="Send" iconOnly compact icon={{ ios: 'arrow.up', android: 'send' }} onPress={() => {}} />
        </View>
      </Card>

      <Txt variant="title2">Chips · stats · meter</Txt>
      <Card style={{ gap: spacing.m }}>
        <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' }}>
          <Chip label="selected" selected onPress={() => {}} />
          <Chip label="default" onPress={() => {}} />
          <Chip label="static" />
        </View>
        <StatBar label="hp" value={70} color={c.red} />
        <StatBar label="speed" value={25} color={c.green} />
        <ConfidenceMeter busy={false} confidence={0.71} />
      </Card>

      <Txt variant="title2">Mascot moods</Txt>
      <Card style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around' }}>
        {MOODS.map((m) => (
          <View key={m} style={{ alignItems: 'center', width: '33%' }}>
            <Mascot mood={m} size={90} growth={MOODS.indexOf(m) / 5} />
            <Txt variant="caption">{m}</Txt>
          </View>
        ))}
      </Card>

      <Txt variant="title2">Collectible cards · rarity 1–5</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m }}>
        {sample.map((e) => (
          <View key={e!.latin} style={{ width: '47%' }}>
            <CollectibleCard species={speciesFromDex(e!, 'en')} level={3} />
          </View>
        ))}
        {sample[0] ? (
          <View style={{ width: '47%' }}>
            <CollectibleCard species={speciesFromDex(sample[0], 'en')} locked />
          </View>
        ) : null}
      </View>

      <Txt variant="title2">Radii</Txt>
      <View style={{ flexDirection: 'row', gap: spacing.m }}>
        {Object.entries(radius)
          .filter(([k]) => k !== 'pill')
          .map(([k, v]) => (
            <View key={k} style={{ width: 64, height: 64, borderRadius: v, backgroundColor: c.tintSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Txt variant="caption">{k}</Txt>
            </View>
          ))}
      </View>
    </Screen>
  );
}

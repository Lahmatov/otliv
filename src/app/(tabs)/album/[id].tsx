import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Platform, StyleSheet, TextInput, View } from 'react-native';
import { CollectibleCard } from '../../../components/CollectibleCard';
import { Mascot } from '../../../components/Mascot';
import { Button, Card, Chip, Icon, Row, Screen, Section, StatBar, Txt } from '../../../components/ui';
import { useI18n } from '../../../i18n/useI18n';
import { askAboutCreature, ClaudeError, MAX_QUESTION_LENGTH, type ChatTurn } from '../../../lib/claude';
import { findDex, groupInfo, habitatInfo, levelFor, localizeSpecies, speciesHabitat } from '../../../lib/creatures';
import { MAX_NICKNAME_LENGTH, persistFile, useApp } from '../../../lib/store';
import { isSupported as isScanSupported, preview as previewModel, scan } from '../../../../modules/otliv-depth-scan';
import { useAiTransport } from '../../../lib/useAi';
import { alpha, radius, rarityColor, spacing, type, useTheme } from '../../../theme';

const scanSupported = isScanSupported();

const dangerEmoji = { none: '✅', pinch: '🦀', prickly: '🌵', sting: '⚡', bite: '🦷', venomous: '☠️' } as const;

// Защита от случайных больших трат с ключа: не больше 15 вопросов за одно открытие карточки.
const MAX_QUESTIONS_PER_VISIT = 15;

export default function CreatureScreen() {
  const c = useTheme();
  const { t, lang } = useI18n();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { catches, updateCatch, removeCatch } = useApp();
  const transport = useAiTransport();
  const item = catches.find((x) => x.id === id);
  const [nick, setNick] = useState(item?.nickname ?? '');
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [scanning, setScanning] = useState(false);

  if (!item) {
    return (
      <Screen>
        <Txt color={c.secondaryLabel} style={{ textAlign: 'center' }}>
          {t('creature.notFound')}
        </Txt>
      </Screen>
    );
  }

  const sp = localizeSpecies(item.species, lang);
  const g = groupInfo[sp.group];
  const same = catches.filter((x) => x.speciesKey === item.speciesKey);
  const level = levelFor(same.length);
  const asked = chat.filter((x) => x.role === 'user').length;
  const tired = asked >= MAX_QUESTIONS_PER_VISIT;
  const name = item.nickname || sp.name;

  const ask = async (q: string) => {
    if (!transport || !q.trim() || asking || tired) return;
    setAsking(true);
    setQuestion('');
    const history = chat;
    setChat([...history, { role: 'user', text: q }]);
    try {
      const answer = await askAboutCreature(transport, lang, sp, history, q);
      setChat([...history, { role: 'user', text: q }, { role: 'assistant', text: answer ?? t('claude.chatRefusal') }]);
    } catch (e) {
      const msg = e instanceof ClaudeError ? t(`claude.${e.code}`, { s: e.status ?? '?' }) : t('claude.server', { s: '?' });
      setChat([...history, { role: 'user', text: q }, { role: 'assistant', text: `⚠️ ${msg}` }]);
    } finally {
      setAsking(false);
    }
  };

  const runScan = async () => {
    setScanning(true);
    try {
      const res = await scan({ title: t('scan.title'), hint: t('scan.hint'), doneLabel: t('scan.done'), cancelLabel: t('common.cancel') });
      if (!res) return;
      const modelUri = persistFile(res.modelUri, `${item.id}.${res.format}`);
      const previewUri = res.previewUri ? persistFile(res.previewUri, `${item.id}_scan.png`) : null;
      await updateCatch(item.id, { model: { uri: modelUri, format: res.format, previewUri }, sizeCmMeasured: res.sizeCm, remote: { ...item.remote, modelPath: null } });
    } catch {
      Alert.alert(t('scan.failed'));
    } finally {
      setScanning(false);
    }
  };

  const remove = () =>
    Alert.alert(t('creature.delete.title'), t('creature.delete.body'), [
      { text: t('common.keep'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          await removeCatch(item.id);
          router.back();
        },
      },
    ]);

  const inputStyle = [type.body, { flex: 1, minWidth: 0, color: c.label, backgroundColor: c.fill, borderRadius: radius.pill, paddingHorizontal: spacing.l, minHeight: 40 }];

  return (
    <Screen>
      <Stack.Screen options={{ title: name }} />

      {fresh ? (
        <Card style={{ backgroundColor: alpha(c.green, c.dark ? 0.18 : 0.12), flexDirection: 'row', gap: spacing.m, alignItems: 'center' }}>
          <Mascot mood="happy" size={64} />
          <View style={{ flex: 1 }}>
            <Txt variant="headline">{same.length === 1 ? t('creature.celebrate.new') : t('creature.celebrate.level', { n: level })}</Txt>
            <Txt variant="subheadline" color={c.secondaryLabel}>
              {t('creature.release')}
            </Txt>
          </View>
        </Card>
      ) : null}

      <CollectibleCard species={sp} photoUri={item.photoUri} stickerUri={item.stickerUri} nickname={item.nickname} level={level} count={same.length} size="large" />

      <View style={{ gap: spacing.s }}>
        {item.nickname ? (
          <Txt variant="subheadline" color={c.secondaryLabel}>
            {sp.name}
          </Txt>
        ) : null}
        <Txt variant="subheadline" color={c.secondaryLabel} style={{ fontStyle: 'italic' }}>
          {sp.latin}
        </Txt>
        <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' }}>
          {sp.danger && !(sp.danger === 'none' && (speciesHabitat(sp) === 'zoo' || sp.stats.hp >= 70)) ? <Chip label={`${dangerEmoji[sp.danger]} ${t(`danger.${sp.danger}`)}`} color={sp.danger === 'none' ? alpha(c.green, 0.2) : alpha(c.red, sp.danger === 'venomous' ? 0.3 : 0.16)} /> : null}
          {sp.protected ? <Chip label={`🛡️ ${t('creature.protected')}`} color={alpha(c.sun, 0.4)} /> : null}
          <Chip label={`${habitatInfo[speciesHabitat(sp)].emoji} ${t(`habitat.${speciesHabitat(sp)}`)}`} />
          {sp.iucn ? <Chip label={`🌐 ${t(`iucn.${sp.iucn}`)}`} color={sp.iucn === 'LC' ? undefined : alpha(c.orange, ['EN', 'CR', 'EW'].includes(sp.iucn) ? 0.35 : 0.2)} /> : null}
          {sp.continent && sp.continent !== 'europe' ? <Chip label={`🧭 ${t('creature.origin')}: ${t(`continent.${sp.continent}`)}`} /> : null}
          {sp.inPortugal && speciesHabitat(sp) !== 'seashore' ? <Chip label={`🇵🇹 ${t('creature.inPortugal')}`} /> : null}
        </View>
      </View>

      <Section title={t('creature.stats')}>
        <View style={{ padding: spacing.l, paddingVertical: spacing.m }}>
          <StatBar label={t('creature.hp')} value={sp.stats.hp} color={c.red} />
          <StatBar label={t('creature.attack')} value={sp.stats.attack} color={c.orange} />
          <StatBar label={t('creature.defense')} value={sp.stats.defense} color={c.tint} />
          <StatBar label={t('creature.speed')} value={sp.stats.speed} color={c.green} />
        </View>
      </Section>

      <Section title={t('creature.nickname')}>
        <View style={{ flexDirection: 'row', gap: spacing.s, alignItems: 'center', padding: spacing.m }}>
          <TextInput
            value={nick}
            onChangeText={setNick}
            maxLength={MAX_NICKNAME_LENGTH}
            placeholder={t('creature.nickname.ph')}
            placeholderTextColor={c.secondaryLabel}
            style={inputStyle}
            accessibilityLabel={t('creature.nickname')}
            returnKeyType="done"
            onSubmitEditing={() => updateCatch(item.id, { nickname: nick })}
          />
          <Button title={t('common.save')} compact variant="tinted" onPress={() => updateCatch(item.id, { nickname: nick })} disabled={(item.nickname ?? '') === nick.trim()} />
        </View>
      </Section>

      <Section title={t('creature.about')} footer={[item.identifiedBy === 'claude' && !findDex(sp.key) ? t('ai.label') : null, sp.lang && sp.lang !== lang ? t('creature.langNote') : null].filter(Boolean).join(' · ') || undefined}>
        {sp.zone ? <Info label={t('creature.zone')} text={t(`zone.${sp.zone}`)} /> : null}
        <Info label={t('creature.shape')} text={sp.shape} />
        <Info label={t('creature.size')} text={t('creature.size.value', { v: sp.sizeCm })} />
        <Info label={t('creature.habitat')} text={sp.habitat} />
        <Info label={t('creature.diet')} text={sp.diet} />
        <Info label={t('creature.safety')} text={sp.safety} />
        <Info label={t('creature.care')} text={sp.careTip} />
      </Section>

      <Section title={t('creature.facts')}>
        {sp.facts.map((f, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: spacing.m, padding: spacing.l, alignItems: 'flex-start' }}>
            <Icon name={{ ios: 'sparkles', android: 'auto_awesome' }} size={18} color={c.yellow} style={{ marginTop: 2 }} />
            <Txt style={{ flex: 1 }}>{f}</Txt>
          </View>
        ))}
      </Section>

      <Section title={t('creature.ask')} footer={transport ? t('ai.label') : undefined}>
        {!transport ? (
          <View style={{ padding: spacing.l, gap: spacing.m }}>
            <Txt color={c.secondaryLabel}>{t('creature.ask.noKey', { name: sp.name })}</Txt>
            <Button title={t('creature.ask.toSettings')} compact variant="tinted" onPress={() => router.navigate('/settings')} style={{ alignSelf: 'flex-start' }} />
          </View>
        ) : (
          <View style={{ padding: spacing.m, gap: spacing.s }}>
            {chat.map((m, i) => (
              <View
                key={i}
                style={[
                  styles.bubble,
                  m.role === 'user' ? { alignSelf: 'flex-end', backgroundColor: c.tint } : { alignSelf: 'flex-start', backgroundColor: c.cardInset },
                ]}
              >
                <Txt color={m.role === 'user' ? c.onTint : c.label}>{m.text}</Txt>
              </View>
            ))}
            {asking ? (
              <Txt variant="footnote" color={c.secondaryLabel}>
                {g.emoji} {t('creature.ask.thinking')}
              </Txt>
            ) : null}
            {tired ? (
              <Txt variant="footnote" color={c.secondaryLabel}>
                {t('creature.ask.tired')}
              </Txt>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s }}>
                {(['creature.ask.q1', 'creature.ask.q2', 'creature.ask.q3', 'creature.ask.q4'] as const).map((k) => (
                  <Chip key={k} label={t(k)} onPress={asking ? undefined : () => ask(t(k))} />
                ))}
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: spacing.s, alignItems: 'center' }}>
              <TextInput
                value={question}
                onChangeText={setQuestion}
                maxLength={MAX_QUESTION_LENGTH}
                placeholder={t('creature.ask.ph')}
                placeholderTextColor={c.secondaryLabel}
                style={inputStyle}
                onSubmitEditing={() => ask(question)}
                returnKeyType="send"
                editable={!tired}
                accessibilityLabel={t('creature.ask.ph')}
              />
              <Button title={t('common.send')} iconOnly icon={{ ios: 'arrow.up', android: 'send' }} compact onPress={() => ask(question)} disabled={asking || tired || !question.trim()} style={{ paddingHorizontal: 10, minWidth: 40 }} />
            </View>
          </View>
        )}
      </Section>

      <Section title={t('creature.lidar')}>
        <View style={{ padding: spacing.l, gap: spacing.m }}>
          {item.model?.previewUri ? <Image source={{ uri: item.model.previewUri }} style={{ width: '100%', aspectRatio: 1.3, borderRadius: radius.m }} accessibilityIgnoresInvertColors /> : null}
          {item.sizeCmMeasured ? (
            <Txt variant="headline">
              📏 {t('scan.size', { x: item.sizeCmMeasured.x.toFixed(1), y: item.sizeCmMeasured.y.toFixed(1), z: item.sizeCmMeasured.z.toFixed(1) })}
            </Txt>
          ) : null}
          {item.model && item.model.format === 'usdz' ? (
            <Button title={t('scan.view')} variant="tinted" compact icon={{ ios: 'arkit', android: 'view_in_ar' }} onPress={() => previewModel(item.model!.uri).catch(() => {})} />
          ) : null}
          {scanSupported ? (
            <Button title={t('scan.button')} variant="sun" icon={{ ios: 'cube.transparent', android: 'view_in_ar' }} loading={scanning} onPress={runScan} />
          ) : (
            <Txt variant="callout" color={c.secondaryLabel}>
              {t('scan.unsupported')}
            </Txt>
          )}
        </View>
      </Section>

      <Section title={t('creature.sightings')}>
        {same.map((x) => (
          <Row
            key={x.id}
            title={x.beachName ?? t('creature.unknownBeach')}
            value={new Date(x.caughtAt).toLocaleDateString(lang)}
            subtitle={x.identifiedBy === 'claude' && x.confidence != null ? t('catch.confidence', { p: Math.round(x.confidence * 100) }) : undefined}
          />
        ))}
      </Section>

      <Button title={t('creature.delete')} variant="destructive" icon={{ ios: 'trash', android: 'delete' }} onPress={remove} />
    </Screen>
  );
}

function Info({ label, text }: { label: string; text: string }) {
  const c = useTheme();
  return (
    <View style={{ paddingHorizontal: spacing.l, paddingVertical: spacing.m, gap: 2 }} accessible>
      <Txt variant="footnote" color={c.secondaryLabel}>
        {label}
      </Txt>
      <Txt>{text}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { aspectRatio: 1.2, borderRadius: radius.l, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  bubble: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, maxWidth: '85%' },
});

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Platform, StyleSheet, TextInput, View } from 'react-native';
import { Button, Card, Chip, Icon, Row, Screen, Section, StatBar, Txt } from '../../../components/ui';
import { useI18n } from '../../../i18n/useI18n';
import { askAboutCreature, ClaudeError, MAX_QUESTION_LENGTH, type ChatTurn } from '../../../lib/claude';
import { groupInfo, levelFor, localizeSpecies } from '../../../lib/creatures';
import { MAX_NICKNAME_LENGTH, useApp } from '../../../lib/store';
import { alpha, radius, rarityColor, spacing, type, useTheme } from '../../../theme';

// Защита от случайных больших трат с ключа: не больше 15 вопросов за одно открытие карточки.
const MAX_QUESTIONS_PER_VISIT = 15;

export default function CreatureScreen() {
  const c = useTheme();
  const { t, lang } = useI18n();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { catches, apiKey, updateCatch, removeCatch } = useApp();
  const item = catches.find((x) => x.id === id);
  const [nick, setNick] = useState(item?.nickname ?? '');
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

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
    if (!apiKey || !q.trim() || asking || tired) return;
    setAsking(true);
    setQuestion('');
    const history = chat;
    setChat([...history, { role: 'user', text: q }]);
    try {
      const answer = await askAboutCreature(apiKey, lang, sp, history, q);
      setChat([...history, { role: 'user', text: q }, { role: 'assistant', text: answer ?? t('claude.chatRefusal') }]);
    } catch (e) {
      const msg = e instanceof ClaudeError ? t(`claude.${e.code}`, { s: e.status ?? '?' }) : t('claude.server', { s: '?' });
      setChat([...history, { role: 'user', text: q }, { role: 'assistant', text: `⚠️ ${msg}` }]);
    } finally {
      setAsking(false);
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
          <Icon name={{ ios: 'checkmark.seal.fill', android: 'verified' }} color={c.green} size={30} />
          <View style={{ flex: 1 }}>
            <Txt variant="headline">{same.length === 1 ? t('creature.celebrate.new') : t('creature.celebrate.level', { n: level })}</Txt>
            <Txt variant="subheadline" color={c.secondaryLabel}>
              {t('creature.release')}
            </Txt>
          </View>
        </Card>
      ) : null}

      <View style={[styles.hero, { backgroundColor: alpha(g.color, c.dark ? 0.28 : 0.16) }]}>
        {item.photoUri ? <Image source={{ uri: item.photoUri }} style={StyleSheet.absoluteFill} /> : <Txt style={{ fontSize: 120, lineHeight: 140 }}>{g.emoji}</Txt>}
      </View>

      <View style={{ gap: spacing.s }}>
        <Txt variant="title1">{name}</Txt>
        <Txt variant="subheadline" color={c.secondaryLabel} style={{ fontStyle: 'italic' }}>
          {item.nickname ? `${sp.name} · ` : ''}
          {sp.latin}
        </Txt>
        <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' }}>
          <Chip label={`${g.emoji} ${t(`group.${sp.group}`)}`} color={alpha(g.color, 0.22)} />
          <Chip label={`${'★'.repeat(sp.rarity)} ${t(`rarity.${sp.rarity}`)}`} color={alpha(rarityColor(sp.rarity, c) === c.secondaryLabel ? '#8E8E93' : rarityColor(sp.rarity, c), 0.22)} />
          <Chip label={t('album.level', { n: level })} />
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

      <Section title={t('creature.about')} footer={sp.lang && sp.lang !== lang ? t('creature.langNote') : undefined}>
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

      <Section title={t('creature.ask')}>
        {!apiKey ? (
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
        <Row
          leading={<Icon name={{ ios: 'cube.transparent', android: 'view_in_ar' }} color={c.purple} />}
          title={Platform.OS === 'ios' ? t('creature.lidar.ios') : t('creature.lidar.android')}
        />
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

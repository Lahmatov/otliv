import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Body, Card, CartoonButton, Pill, StatBar, Title } from '../../components/ui';
import { askAboutCreature, MAX_QUESTION_LENGTH, type ChatTurn } from '../../lib/claude';
import { groupInfo, levelFor } from '../../lib/creatures';
import { MAX_NICKNAME_LENGTH, useApp } from '../../lib/store';
import { border, colors, fonts, radius, rarityInfo } from '../../theme';

// Защита от случайных больших трат с ключа: не больше 15 вопросов за одно открытие карточки.
const MAX_QUESTIONS_PER_VISIT = 15;
const QUICK_QUESTIONS = ['Чем ты питаешься?', 'Кто твои враги?', 'Сколько ты живёшь?', 'Как ты дышишь?'];

export default function CreatureScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { catches, apiKey, updateCatch, removeCatch } = useApp();
  const item = catches.find((c) => c.id === id);
  const [nick, setNick] = useState(item?.nickname ?? '');
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

  if (!item) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Body>Карточка не найдена</Body>
      </View>
    );
  }

  const sp = item.species;
  const g = groupInfo[sp.group];
  const r = rarityInfo[sp.rarity];
  const same = catches.filter((c) => c.speciesKey === item.speciesKey);
  const level = levelFor(same.length);

  const ask = async (q: string) => {
    if (!apiKey || !q.trim() || asking) return;
    if (chat.filter((t) => t.role === 'user').length >= MAX_QUESTIONS_PER_VISIT) return;
    setAsking(true);
    setQuestion('');
    const history = chat;
    setChat([...history, { role: 'user', text: q }]);
    try {
      const answer = await askAboutCreature(apiKey, sp, history, q);
      setChat([...history, { role: 'user', text: q }, { role: 'assistant', text: answer }]);
    } catch (e) {
      setChat([...history, { role: 'user', text: q }, { role: 'assistant', text: `😿 ${e instanceof Error ? e.message : String(e)}` }]);
    } finally {
      setAsking(false);
    }
  };

  const remove = () =>
    Alert.alert('Удалить находку?', 'Фото и карточка этой находки исчезнут из альбома.', [
      { text: 'Оставить', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          await removeCatch(item.id);
          router.back();
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: item.nickname || sp.nameRu }} />
      {fresh ? (
        <Card color={colors.sun} style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 40 }}>🎉</Text>
          <Title style={{ fontSize: 22, textAlign: 'center' }}>{same.length === 1 ? 'Новый вид в альбоме!' : `Уровень ${level}!`}</Title>
          <Body style={{ textAlign: 'center' }}>Теперь бережно отпусти его домой 🌊</Body>
        </Card>
      ) : null}

      {/* Большая коллекционная карточка */}
      <View style={[styles.bigCard, { backgroundColor: g.color, borderColor: r.color }]}>
        <View style={styles.cardTop}>
          <Text style={styles.cardName} numberOfLines={1}>
            {item.nickname || sp.nameRu}
          </Text>
          <Text style={styles.cardHp}>❤️ {sp.stats.hp}</Text>
        </View>
        <View style={styles.photoFrame}>
          {item.photoUri ? <Image source={{ uri: item.photoUri }} style={{ width: '100%', height: '100%' }} /> : <Text style={{ fontSize: 110 }}>{g.emoji}</Text>}
        </View>
        <View style={styles.pills}>
          <Pill text={`${g.emoji} ${g.label}`} color={colors.white} />
          <Pill text={`${r.stars} ${r.label}`} color={r.color} />
          <Pill text={`Ур. ${level}`} color={colors.sun} />
        </View>
        <Body style={{ fontStyle: 'italic', marginTop: 6 }}>{sp.latin}</Body>
        <View style={{ marginTop: 8 }}>
          <StatBar label="Здоровье" value={sp.stats.hp} color={colors.coral} />
          <StatBar label="Атака" value={sp.stats.attack} color={colors.sun} />
          <StatBar label="Защита" value={sp.stats.defense} color={colors.seaDeep} />
          <StatBar label="Скорость" value={sp.stats.speed} color={colors.leaf} />
        </View>
      </View>

      <Card>
        <Text style={styles.h}>✏️ Имя-прозвище</Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput
            value={nick}
            onChangeText={setNick}
            maxLength={MAX_NICKNAME_LENGTH}
            placeholder={`Например, ${sp.group === 'crab' ? 'Щипун' : 'Пузырик'}`}
            placeholderTextColor={colors.muted}
            style={[styles.input, { flex: 1 }]}
            accessibilityLabel="Имя-прозвище"
          />
          <CartoonButton label="OK" small onPress={() => updateCatch(item.id, { nickname: nick.trim() || null })} />
        </View>
      </Card>

      <Card>
        <Info label="🧩 Форма и приметы" text={sp.shape} />
        <Info label="📏 Размер" text={`${sp.sizeCm} см`} />
        <Info label="🏠 Где живёт" text={sp.habitat} />
        <Info label="🍽️ Что ест" text={sp.diet} />
        <Info label="⚠️ Можно ли трогать" text={sp.safety} />
        <Info label="💚 Как отпустить" text={sp.careTip} />
      </Card>

      <Card color={colors.sandLight}>
        <Text style={styles.h}>🤓 Удивительные факты</Text>
        {sp.facts.map((f, i) => (
          <Body key={i} style={{ marginVertical: 3 }}>
            • {f}
          </Body>
        ))}
      </Card>

      <Card color={colors.skyLight}>
        <Text style={styles.h}>💬 Спроси меня!</Text>
        {!apiKey ? (
          <>
            <Body>Добавь свой ключ Claude в настройках — и {sp.nameRu.toLowerCase()} ответит на любые вопросы.</Body>
            <CartoonButton label="К настройкам" emoji="🔑" small onPress={() => router.push('/settings')} style={{ marginTop: 10 }} />
          </>
        ) : (
          <>
            {chat.map((t, i) => (
              <View key={i} style={[styles.bubble, t.role === 'user' ? styles.bubbleMe : styles.bubbleIt]}>
                <Body>{t.role === 'assistant' ? `${g.emoji} ` : ''}{t.text}</Body>
              </View>
            ))}
            {asking ? <Body style={{ color: colors.muted }}>{g.emoji} думает…</Body> : null}
            {chat.filter((t) => t.role === 'user').length >= MAX_QUESTIONS_PER_VISIT ? (
              <Body style={{ color: colors.muted }}>Я устал болтать 😴 Загляни ко мне попозже!</Body>
            ) : null}
            <View style={styles.quick}>
              {QUICK_QUESTIONS.map((q) => (
                <CartoonButton key={q} label={q} small color={colors.white} disabled={asking} onPress={() => ask(q)} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <TextInput
                value={question}
                onChangeText={setQuestion}
                maxLength={MAX_QUESTION_LENGTH}
                placeholder="Свой вопрос…"
                placeholderTextColor={colors.muted}
                style={[styles.input, { flex: 1 }]}
                onSubmitEditing={() => ask(question)}
                returnKeyType="send"
                accessibilityLabel="Вопрос животному"
              />
              <CartoonButton label="➤" small disabled={asking || !question.trim()} onPress={() => ask(question)} />
            </View>
          </>
        )}
      </Card>

      <Card color={colors.white}>
        <Text style={styles.h}>📐 3D-форма (LiDAR)</Text>
        <Body>
          {Platform.OS === 'ios'
            ? 'Скоро: на iPhone Pro с LiDAR можно будет сделать объёмный скан находки и крутить её в альбоме.'
            : 'Скоро: объёмный скан находки через камеру глубины (ARCore Depth).'}
        </Body>
      </Card>

      <Card>
        <Text style={styles.h}>📍 Находки этого вида ({same.length})</Text>
        {same.map((c) => (
          <Body key={c.id} style={{ fontSize: 15 }}>
            {new Date(c.caughtAt).toLocaleDateString('ru-RU')} — {c.beachName ?? 'неизвестный пляж'}
            {c.identifiedBy === 'claude' && c.confidence != null ? ` · ${Math.round(c.confidence * 100)}%` : ''}
          </Body>
        ))}
      </Card>

      <CartoonButton label="Удалить находку" emoji="🗑️" small color="#FFD6D1" onPress={remove} />
    </ScrollView>
  );
}

function Info({ label, text }: { label: string; text: string }) {
  return (
    <View style={{ marginVertical: 5 }}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Body>{text}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 16, paddingBottom: 48 },
  bigCard: { borderWidth: 6, borderRadius: radius.l, padding: 14 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardName: { fontFamily: fonts.bold, fontSize: 24, color: colors.ink, flex: 1 },
  cardHp: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  photoFrame: {
    aspectRatio: 1.1,
    borderRadius: radius.m,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  h: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink, marginBottom: 6 },
  infoLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.muted },
  input: {
    borderWidth: border - 1,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    paddingHorizontal: 16,
    minHeight: 46,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
  },
  bubble: { padding: 10, borderRadius: radius.m, borderWidth: 2, borderColor: colors.ink, marginVertical: 4, maxWidth: '90%' },
  bubbleMe: { alignSelf: 'flex-end', backgroundColor: colors.sun },
  bubbleIt: { alignSelf: 'flex-start', backgroundColor: colors.white },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});

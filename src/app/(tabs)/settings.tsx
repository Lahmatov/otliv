import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { ParentalGate } from '../../components/ParentalGate';
import { Body, Card, CartoonButton, Title } from '../../components/ui';
import { useApp } from '../../lib/store';
import { border, colors, fonts, radius } from '../../theme';

export default function SettingsScreen() {
  const { apiKey, setApiKey } = useApp();
  const [draft, setDraft] = useState('');

  const masked = apiKey ? `${apiKey.slice(0, 10)}…${apiKey.slice(-4)}` : null;

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <Card color={colors.sand}>
        <Title style={{ fontSize: 24 }}>🔑 Ключ Claude</Title>
        <Body style={{ marginTop: 6 }}>
          С ключом приложение узнаёт морских жителей по фото и отвечает на вопросы о них. Ключ хранится только на этом телефоне в защищённом хранилище и отправляется
          напрямую в Anthropic.
        </Body>
        <ParentalGate>
        {masked ? (
          <>
            <Text style={styles.current}>✅ Подключён: {masked}</Text>
            <CartoonButton
              label="Отключить ключ"
              small
              color={colors.white}
              onPress={() =>
                Alert.alert('Отключить ключ?', 'Распознавание по фото перестанет работать.', [
                  { text: 'Отмена', style: 'cancel' },
                  { text: 'Отключить', style: 'destructive', onPress: () => setApiKey(null) },
                ])
              }
              style={{ marginTop: 8 }}
            />
          </>
        ) : (
          <>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="sk-ant-…"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              maxLength={300}
              textContentType="password"
              importantForAutofill="no"
              style={styles.input}
              accessibilityLabel="Ключ API"
            />
            <CartoonButton
              label="Сохранить"
              emoji="💾"
              disabled={!draft.trim()}
              onPress={async () => {
                try {
                  await setApiKey(draft);
                  setDraft('');
                } catch (e) {
                  Alert.alert('Ключ не сохранён', e instanceof Error ? e.message : String(e));
                }
              }}
              style={{ marginTop: 10 }}
            />
            <CartoonButton
              label="Где взять ключ?"
              small
              color={colors.white}
              onPress={() => Linking.openURL('https://platform.claude.com/settings/keys')}
              style={{ marginTop: 10 }}
            />
          </>
        )}
        </ParentalGate>
        <Body style={{ fontSize: 13, color: colors.muted, marginTop: 10 }}>
          👨‍👩‍👧 Для взрослых: запросы оплачиваются с вашего аккаунта Anthropic. Установите лимит расходов в консоли.
        </Body>
      </Card>

      <Card>
        <Title style={{ fontSize: 22 }}>🌊 Правила юного исследователя</Title>
        <Body>• Ходи на отлив только со взрослыми.</Body>
        <Body>• Следи за временем — вода возвращается быстро!</Body>
        <Body>• Переворачивай камни аккуратно и клади обратно.</Body>
        <Body>• Фотографируй и отпускай — в альбоме останется карточка.</Body>
        <Body>• Не трогай медуз, ежей и незнакомых существ голыми руками.</Body>
      </Card>

      <Body style={{ fontSize: 13, color: colors.muted, textAlign: 'center' }}>Данные о приливах: Open-Meteo (CC BY 4.0)</Body>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 16, paddingBottom: 40 },
  current: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, marginTop: 10 },
  input: {
    marginTop: 12,
    borderWidth: border,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    paddingHorizontal: 18,
    minHeight: 52,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
  },
});

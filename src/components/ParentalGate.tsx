import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { border, colors, fonts, radius } from '../theme';
import { Body, CartoonButton } from './ui';

function makeTask() {
  const a = 6 + Math.floor(Math.random() * 7); // 6..12
  const b = 3 + Math.floor(Math.random() * 7); // 3..9
  return { a, b, answer: a * b };
}

/**
 * Родительский замок: прячет настройки для взрослых (ключ, внешние ссылки)
 * за примером на умножение, который маленький ребёнок не решит случайно.
 * Требование App Store / Google Play для приложений в детской категории.
 */
export function ParentalGate({ children }: { children: ReactNode }) {
  const [task, setTask] = useState(makeTask);
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [wrong, setWrong] = useState(false);

  if (open) return <>{children}</>;

  const check = () => {
    if (Number(value) === task.answer) {
      setOpen(true);
    } else {
      setWrong(true);
      setValue('');
      setTask(makeTask());
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.h}>👨‍👩‍👧 Только для взрослых</Text>
      <Body>Чтобы открыть, реши пример: сколько будет {task.a} × {task.b}?</Body>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput
          value={value}
          onChangeText={(t) => setValue(t.replace(/\D/g, '').slice(0, 3))}
          keyboardType="number-pad"
          maxLength={3}
          style={styles.input}
          accessibilityLabel={`Ответ на пример ${task.a} умножить на ${task.b}`}
          onSubmitEditing={check}
        />
        <CartoonButton label="Открыть" small onPress={check} disabled={!value} />
      </View>
      {wrong ? <Body style={{ color: colors.coral }}>Не то — попробуй новый пример.</Body> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  h: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink },
  input: {
    flex: 1,
    borderWidth: border,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    paddingHorizontal: 18,
    minHeight: 50,
    fontFamily: fonts.bold,
    fontSize: 20,
    color: colors.ink,
  },
});

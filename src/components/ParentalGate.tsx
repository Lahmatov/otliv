import { useState, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import { useI18n } from '../i18n/useI18n';
import { radius, spacing, type, useTheme } from '../theme';
import { Button, Txt } from './ui';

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
  const c = useTheme();
  const { t } = useI18n();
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
    <View style={{ padding: spacing.l, gap: spacing.m }}>
      <Txt variant="headline">{t('gate.title')}</Txt>
      <Txt color={c.secondaryLabel}>{t('gate.body', { a: task.a, b: task.b })}</Txt>
      <View style={{ flexDirection: 'row', gap: spacing.s, alignItems: 'center' }}>
        <TextInput
          value={value}
          onChangeText={(v) => setValue(v.replace(/\D/g, '').slice(0, 3))}
          keyboardType="number-pad"
          maxLength={3}
          style={[type.title3, { flex: 1, minWidth: 0, color: c.label, backgroundColor: c.fill, borderRadius: radius.m, paddingHorizontal: spacing.l, minHeight: 44 }]}
          accessibilityLabel={t('gate.a11y')}
          onSubmitEditing={check}
        />
        <Button title={t('gate.open')} compact onPress={check} disabled={!value} />
      </View>
      {wrong ? (
        <Txt variant="footnote" color={c.red}>
          {t('gate.wrong')}
        </Txt>
      ) : null}
    </View>
  );
}

// Знакомство с Отиком при первом запуске: 4 экрана, в конце — регистрация семьи (для взрослых) или «сначала приливы».
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Mascot, type MascotMood } from '../components/Mascot';
import { Button, Paper, Tape, Txt, softShadow } from '../components/ui';
import type { Key } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { useAuth } from '../lib/auth';
import { useApp } from '../lib/store';
import { spacing, useTheme } from '../theme';

const SLIDES: { mood: MascotMood; title: Key; body: Key; emoji: string }[] = [
  { mood: 'happy', title: 'welcome.s1.title', body: 'welcome.s1.body', emoji: '👋' },
  { mood: 'curious', title: 'welcome.s2.title', body: 'welcome.s2.body', emoji: '🌊' },
  { mood: 'idle', title: 'welcome.s3.title', body: 'welcome.s3.body', emoji: '📸' },
  { mood: 'warning', title: 'welcome.s4.title', body: 'welcome.s4.body', emoji: '👨‍👩‍👧' },
];

export default function Welcome() {
  const c = useTheme();
  const { t } = useI18n();
  const { setOnboarded } = useApp();
  const auth = useAuth();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const last = page === SLIDES.length - 1;

  const finish = async (to: '/account' | '/tides') => {
    await setOnboarded(true);
    router.replace('/tides');
    if (to === '/account') router.push('/account');
  };

  const go = (i: number) => {
    scroller.current?.scrollTo({ x: i * width, animated: true });
    setPage(i);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / width));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.heroTide }}>
      <Paper />
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.top}>
        {!last ? <Button title={t('welcome.skip')} variant="plain" compact onPress={() => go(SLIDES.length - 1)} /> : <View style={{ height: 48 }} />}
      </View>
      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} scrollEventThrottle={16}>
        {SLIDES.map((s) => (
          <View key={s.title} style={[styles.slide, { width }]}>
            <View style={[styles.stage, { backgroundColor: c.stage }, softShadow(c, 5)]}>
              <Tape width={80} rotate={-7} style={{ top: -11, left: 30 }} />
              <Mascot mood={s.mood} size={200} growth={0.4} accessibilityLabel={t('mascot.a11y')} />
              <Txt style={{ fontSize: 44, lineHeight: 52, position: 'absolute', top: spacing.l, right: spacing.l }}>{s.emoji}</Txt>
            </View>
            <Txt variant="largeTitle" style={{ textAlign: 'center' }} accessibilityRole="header">
              {t(s.title)}
            </Txt>
            <Txt variant="body" color={c.secondaryLabel} style={{ textAlign: 'center' }}>
              {t(s.body)}
            </Txt>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots} accessible accessibilityLabel={`${page + 1} / ${SLIDES.length}`}>
        {SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i === page ? c.tint : c.fill, width: i === page ? 28 : 10 }]} />
        ))}
      </View>
      <View style={styles.actions}>
        {last ? (
          <>
            {auth.available ? <Button title={t('welcome.signup')} variant="coral" icon={{ ios: 'person.crop.circle.badge.plus', android: 'person_add' }} onPress={() => finish('/account')} /> : null}
            <Button title={t('welcome.later')} variant={auth.available ? 'tinted' : 'filled'} onPress={() => finish('/tides')} />
          </>
        ) : (
          <Button title={t('welcome.next')} onPress={() => go(page + 1)} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.l },
  slide: { paddingHorizontal: spacing.xl, gap: spacing.l, justifyContent: 'center' },
  stage: { alignSelf: 'center', width: 260, height: 260, borderTopLeftRadius: 16, borderTopRightRadius: 6, borderBottomRightRadius: 18, borderBottomLeftRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: spacing.s, justifyContent: 'center', marginVertical: spacing.l },
  dot: { height: 10, borderRadius: 5 },
  actions: { paddingHorizontal: spacing.xl, paddingBottom: spacing.l, gap: spacing.m },
});

import { Platform } from 'react-native';
import { fonts, type Palette } from '../theme';

/**
 * Заголовок по гайдлайнам: на iOS — большой сворачивающийся заголовок и
 * прозрачная панель (Liquid Glass на iOS 26), на Android — обычная панель Material 3.
 */
export function stackOptions(c: Palette) {
  return {
    headerLargeTitleEnabled: Platform.OS === 'ios',
    headerShadowVisible: false,
    headerLargeTitleShadowVisible: false,
    headerTintColor: c.tint,
    headerTitleStyle: { color: c.label, fontFamily: fonts.serif },
    headerLargeTitleStyle: { color: c.label, fontFamily: fonts.serifBlack },
    headerStyle: Platform.OS === 'ios' ? undefined : { backgroundColor: c.bg },
    contentStyle: { backgroundColor: c.bg },
    headerBackButtonDisplayMode: 'minimal' as const,
  };
}

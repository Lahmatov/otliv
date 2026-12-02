// Наклон телефона для голографического блика карточек: одна общая подписка на DeviceMotion (а не по одной на карточку).
import { DeviceMotion } from 'expo-sensors';
import { Animated, Platform } from 'react-native';

const value = new Animated.Value(0); // -1 … 1 (наклон влево/вправо)
let users = 0;
let sub: { remove: () => void } | null = null;
let available: boolean | null = null;

async function start() {
  if (Platform.OS === 'web') return;
  if (available === null) available = await DeviceMotion.isAvailableAsync().catch(() => false);
  if (!available || sub || users === 0) return;
  DeviceMotion.setUpdateInterval(50);
  sub = DeviceMotion.addListener((m) => {
    const gamma = m.rotation?.gamma ?? 0; // наклон вокруг вертикальной оси, радианы
    value.setValue(Math.max(-1, Math.min(1, gamma / 0.6)));
  });
}

/** Подписаться на наклон; вернёт значение и функцию отписки. Без датчика — null. */
export function acquireTilt(): { tilt: Animated.Value; release: () => void } {
  users += 1;
  start();
  return {
    tilt: value,
    release: () => {
      users = Math.max(0, users - 1);
      if (users === 0 && sub) {
        sub.remove();
        sub = null;
      }
    },
  };
}

export function tiltAvailable(): boolean | null {
  return available;
}

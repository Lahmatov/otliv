// Тихие звуки интерфейса (по брифу: звук привязан к касанию, громкость низкая, есть выключатель в Настройках).
// Звуки не перекрывают музыку/подкасты родителей (mixWithOthers) и не играют в беззвучном режиме iOS.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const SOURCES = {
  tap: require('../../assets/sounds/tap.wav'),
  shutter: require('../../assets/sounds/shutter.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  success: require('../../assets/sounds/success.wav'),
  sparkle: require('../../assets/sounds/sparkle.wav'),
} as const;

export type SoundName = keyof typeof SOURCES;

let enabled = true;
let configured = false;
const players = new Map<SoundName, AudioPlayer>();

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

function player(name: SoundName): AudioPlayer | null {
  try {
    if (!configured) {
      configured = true;
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    }
    let p = players.get(name);
    if (!p) {
      p = createAudioPlayer(SOURCES[name]);
      p.volume = name === 'tap' ? 0.35 : 0.55;
      players.set(name, p);
    }
    return p;
  } catch {
    return null;
  }
}

export function playSound(name: SoundName) {
  if (!enabled) return;
  const p = player(name);
  if (!p) return;
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // звук — не критичен
  }
}

/** Звук открытия карточки по редкости: обычные — перезвон, легендарные — искорки. */
export function playReveal(rarity: number) {
  playSound(rarity >= 4 ? 'sparkle' : 'chime');
}

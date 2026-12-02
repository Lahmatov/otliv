import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Directory, File, Paths } from 'expo-file-system';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';
import { isLang, type LangPref } from '../i18n';
import { presetBeaches, type Beach } from './beaches';
import { migrateCatch, type Catch } from './creatures';
import type { Tombstone } from './syncMerge';

const K_CATCHES = 'otliv.catches.v1';
const K_TOMBSTONES = 'otliv.tombstones.v1';
const K_ONBOARDED = 'otliv.onboarded.v1';
const K_SOUND = 'otliv.sound.v1';
const K_BEACH = 'otliv.beach.v1';
const K_CUSTOM_BEACHES = 'otliv.customBeaches.v1';
const K_API_KEY = 'otliv_anthropic_api_key';
const K_LANG = 'otliv.lang.v1';
const K_THEME = 'otliv.theme.v1';

export type ThemePref = 'system' | 'light' | 'dark';

/** Коды ошибок сохранения ключа — текст берётся из словаря (settings.key.<code>). */
export class KeyError extends Error {
  code: 'invalid' | 'noSecure';
  constructor(code: 'invalid' | 'noSecure') {
    super(code);
    this.code = code;
  }
}

function applyTheme(pref: ThemePref) {
  try {
    Appearance.setColorScheme(pref === 'system' ? 'auto' : pref);
  } catch {
    // на старых платформах — просто следуем системе
  }
}
const SECURE_OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export function isPlausibleApiKey(key: string): boolean {
  return /^sk-ant-[A-Za-z0-9_-]{20,300}$/.test(key);
}

export const MAX_NICKNAME_LENGTH = 24;

interface AppState {
  ready: boolean;
  catches: Catch[];
  beach: Beach;
  customBeaches: Beach[];
  apiKey: string | null;
  langPref: LangPref;
  themePref: ThemePref;
  setLangPref: (p: LangPref) => Promise<void>;
  setThemePref: (p: ThemePref) => Promise<void>;
  addCatch: (c: Catch) => Promise<void>;
  updateCatch: (id: string, patch: Partial<Catch>) => Promise<void>;
  removeCatch: (id: string) => Promise<void>;
  /** Удаления, ещё не отправленные в облако. */
  tombstones: Tombstone[];
  /** Результат синхронизации: новый список находок и оставшиеся надгробия. */
  applySync: (next: Catch[], tombstones: Tombstone[]) => Promise<void>;
  /** Растёт при каждом изменении коллекции — сигнал для фоновой синхронизации. */
  revision: number;
  onboarded: boolean;
  setOnboarded: (v: boolean) => Promise<void>;
  soundOn: boolean;
  setSoundOn: (v: boolean) => Promise<void>;
  selectBeach: (b: Beach) => Promise<void>;
  addCustomBeach: (b: Beach) => Promise<void>;
  setApiKey: (key: string | null) => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function photosDir(): Directory {
  const dir = new Directory(Paths.document, 'catches');
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

/** Копирует фото из временной папки камеры в постоянную папку приложения. */
export function persistPhoto(tmpUri: string, id: string): string {
  return persistFile(tmpUri, `${id}.jpg`);
}

/** Копирует временный файл (стикер, 3D-модель, превью скана) в постоянную папку приложения. */
export function persistFile(tmpUri: string, name: string): string {
  const src = new File(tmpUri);
  const dest = new File(photosDir(), name);
  if (dest.exists) dest.delete();
  src.copy(dest);
  return dest.uri;
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [catches, setCatches] = useState<Catch[]>([]);
  const [beach, setBeach] = useState<Beach>(presetBeaches[0]);
  const [customBeaches, setCustomBeaches] = useState<Beach[]>([]);
  const [apiKey, setApiKeyState] = useState<string | null>(null);
  const [langPref, setLangPrefState] = useState<LangPref>('system');
  const [themePref, setThemePrefState] = useState<ThemePref>('system');
  const [tombstones, setTombstones] = useState<Tombstone[]>([]);
  const [revision, setRevision] = useState(0);
  const [onboarded, setOnboardedState] = useState(true);
  const [soundOn, setSoundOnState] = useState(true);

  useEffect(() => {
    (async () => {
      const [c, b, cb, lp, tp, tb, ob, so] = await Promise.all([
        readJson<Catch[]>(K_CATCHES, []),
        readJson<Beach | null>(K_BEACH, null),
        readJson<Beach[]>(K_CUSTOM_BEACHES, []),
        readJson<string>(K_LANG, 'system'),
        readJson<string>(K_THEME, 'system'),
        readJson<Tombstone[]>(K_TOMBSTONES, []),
        readJson<boolean>(K_ONBOARDED, false),
        readJson<boolean>(K_SOUND, true),
      ]);
      setTombstones(tb);
      setOnboardedState(ob);
      setSoundOnState(so);
      const lang: LangPref = lp === 'system' || isLang(lp) ? (lp as LangPref) : 'system';
      const theme: ThemePref = tp === 'light' || tp === 'dark' ? tp : 'system';
      setLangPrefState(lang);
      setThemePrefState(theme);
      applyTheme(theme);
      let key: string | null = null;
      try {
        key = await SecureStore.getItemAsync(K_API_KEY, SECURE_OPTS);
      } catch {
        key = null;
      }
      setCatches(c.map(migrateCatch));
      if (b) setBeach(b);
      setCustomBeaches(cb);
      setApiKeyState(key);
      setReady(true);
    })();
  }, []);

  const saveCatches = useCallback(async (next: Catch[], bump = true) => {
    setCatches(next);
    if (bump) setRevision((r) => r + 1);
    await AsyncStorage.setItem(K_CATCHES, JSON.stringify(next));
  }, []);

  const saveTombstones = useCallback(async (next: Tombstone[]) => {
    setTombstones(next);
    await AsyncStorage.setItem(K_TOMBSTONES, JSON.stringify(next));
  }, []);

  const value = useMemo<AppState>(
    () => ({
      ready,
      catches,
      beach,
      customBeaches,
      apiKey,
      langPref,
      themePref,
      setLangPref: async (p) => {
        setLangPrefState(p);
        await AsyncStorage.setItem(K_LANG, JSON.stringify(p));
      },
      setThemePref: async (p) => {
        setThemePrefState(p);
        applyTheme(p);
        await AsyncStorage.setItem(K_THEME, JSON.stringify(p));
      },
      addCatch: (c) => saveCatches([{ ...c, updatedAt: new Date().toISOString() }, ...catches]),
      updateCatch: (id, patch) => {
        const safe = { ...patch };
        if (typeof safe.nickname === 'string') safe.nickname = safe.nickname.trim().slice(0, MAX_NICKNAME_LENGTH) || null;
        return saveCatches(catches.map((x) => (x.id === id ? { ...x, ...safe, updatedAt: new Date().toISOString() } : x)));
      },
      removeCatch: async (id) => {
        const victim = catches.find((x) => x.id === id);
        if (victim?.photoUri) {
          try {
            const f = new File(victim.photoUri);
            if (f.exists) f.delete();
          } catch {
            // фото уже нет — не страшно
          }
        }
        await saveTombstones([...tombstones.filter((t) => t.id !== id), { id, deletedAt: new Date().toISOString() }]);
        await saveCatches(catches.filter((x) => x.id !== id));
      },
      tombstones,
      applySync: async (next, tb) => {
        await saveTombstones(tb);
        await saveCatches(next, false);
      },
      revision,
      onboarded,
      setOnboarded: async (v) => {
        setOnboardedState(v);
        await AsyncStorage.setItem(K_ONBOARDED, JSON.stringify(v));
      },
      soundOn,
      setSoundOn: async (v) => {
        setSoundOnState(v);
        await AsyncStorage.setItem(K_SOUND, JSON.stringify(v));
      },
      selectBeach: async (b) => {
        setBeach(b);
        await AsyncStorage.setItem(K_BEACH, JSON.stringify(b));
      },
      addCustomBeach: async (b) => {
        const next = [b, ...customBeaches.filter((x) => x.id !== b.id)];
        setCustomBeaches(next);
        await AsyncStorage.setItem(K_CUSTOM_BEACHES, JSON.stringify(next));
      },
      setApiKey: async (key) => {
        const trimmed = key?.trim() || null;
        if (trimmed && !isPlausibleApiKey(trimmed)) throw new KeyError('invalid');
        if (!(await SecureStore.isAvailableAsync())) throw new KeyError('noSecure');
        // Ключ живёт только в Keychain/Keystore этого устройства и не попадает в бэкапы и на другие устройства.
        if (trimmed) await SecureStore.setItemAsync(K_API_KEY, trimmed, SECURE_OPTS);
        else await SecureStore.deleteItemAsync(K_API_KEY, SECURE_OPTS);
        setApiKeyState(trimmed);
      },
    }),
    [ready, catches, beach, customBeaches, apiKey, langPref, themePref, saveCatches, saveTombstones, tombstones, revision, onboarded, soundOn],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp вне AppStoreProvider');
  return v;
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

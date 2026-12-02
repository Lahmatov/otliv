// Аккаунт семьи: вход (Apple / Google / код на почту), профиль с согласием родителя, синхронизация коллекции, удаление аккаунта.
// Регистрирует взрослый (за родительским замком); ребёнок в профиле — только прозвище, без имени и почты.
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import type { Lang } from '../i18n';
import { backendConfigured, BackendError, invokeFunction, supabase } from './backend';
import { useApp } from './store';
import { syncCollection } from './sync';

WebBrowser.maybeCompleteAuthSession();

export const CONSENT_VERSION = '2026-12';

export interface Profile {
  childNickname: string | null;
  parentConsentAt: string;
  locale: Lang | null;
}

export type SyncState = 'idle' | 'syncing' | 'error' | 'offline';

interface AuthState {
  /** Бэкенд настроен — регистрация доступна. */
  available: boolean;
  ready: boolean;
  session: Session | null;
  email: string | null;
  profile: Profile | null;
  /** Аккаунт есть и согласие родителя записано. */
  registered: boolean;
  syncState: SyncState;
  lastSyncAt: string | null;
  signInWithApple: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  completeProfile: (p: { childNickname: string | null; locale: Lang }) => Promise<void>;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export class AuthError extends Error {
  code: 'cancelled' | 'unavailable' | 'invalid_code' | 'failed';
  constructor(code: AuthError['code']) {
    super(code);
    this.code = code;
  }
}

const redirectTo = () => Linking.createURL('auth-callback');

export function AuthProvider({ children }: { children: ReactNode }) {
  const app = useApp();
  const [ready, setReady] = useState(!backendConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const syncing = useRef(false);
  const appRef = useRef(app);
  appRef.current = app;

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      return;
    }
    const { data } = await supabase().from('profiles').select('child_nickname,parent_consent_at,locale').eq('id', s.user.id).maybeSingle();
    setProfile(data ? { childNickname: data.child_nickname, parentConsentAt: data.parent_consent_at, locale: data.locale } : null);
  }, []);

  useEffect(() => {
    if (!backendConfigured) return;
    const sb = supabase();
    sb.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session).catch(() => {});
      setReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      loadProfile(s).catch(() => {});
    });
    // Обновление токена только когда приложение на экране (рекомендация Supabase для React Native).
    const appSub = AppState.addEventListener('change', (st) => (st === 'active' ? sb.auth.startAutoRefresh() : sb.auth.stopAutoRefresh()));
    return () => {
      sub.subscription.unsubscribe();
      appSub.remove();
    };
  }, [loadProfile]);

  const registered = !!session && !!profile?.parentConsentAt;

  const syncNow = useCallback(async () => {
    if (!backendConfigured || !session || !profile || syncing.current) return;
    syncing.current = true;
    setSyncState('syncing');
    try {
      const a = appRef.current;
      const res = await syncCollection(session.user.id, a.catches, a.tombstones);
      await a.applySync(res.catches, res.tombstones);
      setLastSyncAt(new Date().toISOString());
      setSyncState('idle');
    } catch (e) {
      setSyncState(e instanceof BackendError && e.code === 'network' ? 'offline' : 'error');
    } finally {
      syncing.current = false;
    }
  }, [session, profile]);

  // Синхронизация: при входе и через 3 с после любого изменения коллекции.
  useEffect(() => {
    if (!registered) return;
    const id = setTimeout(() => {
      syncNow();
    }, 3000);
    return () => clearTimeout(id);
  }, [registered, app.revision, syncNow]);

  const value = useMemo<AuthState>(
    () => ({
      available: backendConfigured,
      ready,
      session,
      email: session?.user.email ?? null,
      profile,
      registered,
      syncState,
      lastSyncAt,
      signInWithApple: async () => {
        if (Platform.OS !== 'ios' || !(await AppleAuthentication.isAvailableAsync())) throw new AuthError('unavailable');
        // Одноразовый nonce: Apple получает хэш, Supabase — исходное значение (защита от повторного использования токена).
        const rawNonce = Crypto.randomUUID();
        const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
        let credential;
        try {
          credential = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL], nonce: hashed });
        } catch (e) {
          if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') throw new AuthError('cancelled');
          throw new AuthError('failed');
        }
        if (!credential.identityToken) throw new AuthError('failed');
        const { error } = await supabase().auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken, nonce: rawNonce });
        if (error) throw new AuthError('failed');
      },
      signInWithGoogle: async () => {
        const sb = supabase();
        const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo(), skipBrowserRedirect: true } });
        if (error || !data.url) throw new AuthError('failed');
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo());
        if (result.type !== 'success') throw new AuthError('cancelled');
        const code = new URL(result.url).searchParams.get('code');
        if (!code) throw new AuthError('failed');
        const { error: exErr } = await sb.auth.exchangeCodeForSession(code);
        if (exErr) throw new AuthError('failed');
      },
      sendEmailCode: async (email) => {
        const { error } = await supabase().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
        if (error) throw new AuthError('failed');
      },
      verifyEmailCode: async (email, code) => {
        const { error } = await supabase().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
        if (error) throw new AuthError('invalid_code');
      },
      completeProfile: async ({ childNickname, locale }) => {
        if (!session) throw new AuthError('failed');
        const row = {
          id: session.user.id,
          child_nickname: childNickname?.trim().slice(0, 24) || null,
          parent_consent_at: new Date().toISOString(),
          consent_version: CONSENT_VERSION,
          locale,
        };
        const { error } = await supabase().from('profiles').upsert(row);
        if (error) throw new AuthError('failed');
        setProfile({ childNickname: row.child_nickname, parentConsentAt: row.parent_consent_at, locale });
      },
      syncNow,
      signOut: async () => {
        await supabase().auth.signOut();
        setProfile(null);
      },
      deleteAccount: async () => {
        // Удаляет фото в хранилище, строки и сам аккаунт (Edge Function с сервисным ключом) — требование App Store 5.1.1(v).
        await invokeFunction('delete-account', {});
        await supabase().auth.signOut();
        setProfile(null);
      },
    }),
    [ready, session, profile, registered, syncState, lastSyncAt, syncNow],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth вне AuthProvider');
  return v;
}

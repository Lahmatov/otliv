import { Redirect } from 'expo-router';
import { useApp } from '../lib/store';

/** Первый запуск — знакомство с Отиком, дальше — главный экран приливов. */
export default function Index() {
  const { onboarded } = useApp();
  return <Redirect href={onboarded ? '/tides' : '/welcome'} />;
}

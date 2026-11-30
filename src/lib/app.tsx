import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, defaultSettings, SETTINGS_ID } from './db';
import { makeT, type TFn } from './i18n';
import type { Settings } from './types';

type Ctx = { settings: Settings; t: TFn; ready: boolean };
const AppCtx = createContext<Ctx>({ settings: defaultSettings(), t: makeT('en'), ready: false });

export function AppProvider({ children }: { children: ReactNode }) {
  const row = useLiveQuery(() => db.settings.get(SETTINGS_ID), [], null);
  const value = useMemo(() => {
    const settings = row ?? defaultSettings();
    return { settings, t: makeT(settings.lang), ready: row !== null };
  }, [row]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export const useApp = () => useContext(AppCtx);

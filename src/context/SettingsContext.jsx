import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { useAuth } from './AuthContext';
import { money as fmtMoney, formatDate, formatDateTime } from '../utils/format';

const SettingsCtx = createContext(null);

const DEFAULTS = {
  pharmacyName: 'PharmaNova', currency: 'BDT', currencySymbol: '৳', timezone: 'Asia/Dhaka', dateFormat: 'DD-MM-YYYY',
  tax: { enabled: false, name: 'VAT', rate: 0 }, stockAlertThreshold: 10, expiryAlertDays: 90, maxDiscountPercent: 20,
  invoice: { prefix: 'INV', footerNote: '', showLogo: true },
};

export function SettingsProvider({ children }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState(DEFAULTS);

  const reload = useCallback(async () => {
    try {
      const { data } = await api.get('/settings/public');
      setSettings({ ...DEFAULTS, ...data.data });
    } catch { /* keep defaults */ }
  }, []);

  useEffect(() => { if (user) reload(); }, [user, reload]);

  const value = useMemo(() => ({
    settings, reload,
    money: (n) => fmtMoney(n, settings.currencySymbol),
    date: (d) => formatDate(d, settings.dateFormat, settings.timezone),
    dateTime: (d) => formatDateTime(d, settings.dateFormat, settings.timezone),
  }), [settings, reload]);

  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

export const useSettings = () => {
  const ctx = useContext(SettingsCtx);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
};

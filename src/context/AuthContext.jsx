import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { tokenStore, setUnauthorizedHandler } from '../api/client';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(() => { tokenStore.clear(); setUser(null); }, []);

  // Restore the session from the real backend (persistent login)
  useEffect(() => {
    setUnauthorizedHandler(clear);
    let alive = true;
    (async () => {
      try {
        const { data } = await api.get('/auth/me');
        if (alive) setUser(data.data.user);
      } catch {
        if (alive) clear();
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [clear]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    tokenStore.set(data.data.token);
    setUser(data.data.user);
    return data.data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    tokenStore.set(data.data.token);
    setUser(data.data.user);
    return data.data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* the local session is cleared regardless */ }
    clear();
  }, [clear]);

  const refresh = useCallback(async () => {
    const { data } = await api.get('/auth/me');
    setUser(data.data.user);
  }, []);

  const can = useCallback((...perms) => {
    if (!user) return false;
    const have = user.permissions || [];
    return have.includes('*') || perms.some((p) => have.includes(p));
  }, [user]);

  const value = useMemo(() => ({ user, loading, login, register, logout, refresh, can, setUser }), [user, loading, login, register, logout, refresh, can]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '../lib/api.js';

const AuthContext = createContext(null);

/** Where a user should land after signing in. */
export const homeFor = (user) => (user?.role === 'employer' ? '/employer' : '/');

/** True when `user` may see a page that needs `role` (any signed-in user when role is omitted). */
export const canAccess = (user, role) => Boolean(user) && (!role || user.role === role);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.me()
      .then(({ user: u }) => setUser(u))
      .catch(() => tokenStore.clear()) // expired or invalid token
      .finally(() => setLoading(false));
  }, []);

  const finish = useCallback(({ token, user: u }) => {
    tokenStore.set(token);
    setUser(u);
    return u;
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    login: async (body) => finish(await api.login(body)),
    register: async (body) => finish(await api.register(body)),
    logout: () => { tokenStore.clear(); setUser(null); },
  }), [user, loading, finish]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

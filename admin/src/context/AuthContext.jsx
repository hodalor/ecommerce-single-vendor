import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!tokenStore.get());

  useEffect(() => {
    if (!tokenStore.get()) return;
      api('/auth/me')
      .then((d) => (d.user.role && d.user.role !== 'customer' ? setUser(d.user) : tokenStore.set(null)))
      .catch(() => tokenStore.set(null))
      .finally(() => setReady(true));
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      login: async (email, password) => {
        const d = await api('/auth/admin/login', { method: 'POST', body: { email, password } });
        tokenStore.set(d.token);
        setUser(d.user);
      },
      logout: () => {
        tokenStore.set(null);
        setUser(null);
      },
      can: (key) => Boolean(user?.permissions?.includes(key)),
    }),
    [user, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!tokenStore.get());

  useEffect(() => {
    if (!tokenStore.get()) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => tokenStore.set(null))
      .finally(() => setReady(true));
  }, []);

  const handleAuth = useCallback(({ user, token }) => {
    tokenStore.set(token);
    setUser(user);
    return user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      login: (email, password) => api('/auth/login', { method: 'POST', body: { email, password } }).then(handleAuth),
      register: (data) => api('/auth/register', { method: 'POST', body: data }).then((d) => (d.token ? handleAuth(d) : d)),
      verifyContact: (body) => api('/auth/verify', { method: 'POST', body }).then(handleAuth),
      resendContact: (body) => api('/auth/resend', { method: 'POST', body }),
      updateProfile: (data) => api('/auth/me', { method: 'PATCH', body: data }).then((d) => setUser(d.user)),
      toggleWish: (productId) => api(`/auth/wishlist/${productId}`, { method: 'POST' }).then((d) => {
        setUser(d.user);
        return d.wished;
      }),
      logout: () => {
        tokenStore.set(null);
        setUser(null);
      },
    }),
    [user, ready, handleAuth]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

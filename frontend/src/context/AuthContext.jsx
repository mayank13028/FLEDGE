import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  api,
  clearTokens,
  getTokens,
  setAuthExpiredHandler,
  setEmailNotVerifiedHandler,
  setTokens,
} from "../lib/api";

const AuthContext = createContext(null);

export function roleHome(role) {
  if (role === "founder") return "/founder/dashboard";
  if (role === "investor") return "/investor/dashboard";
  if (role === "admin") return "/admin";
  return "/";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const loadUser = useCallback(async () => {
    const { access } = getTokens();
    if (!access && import.meta.env.VITE_COOKIE_MODE !== "true") {
      setUser(null);
      setIsLoading(false);
      return null;
    }
    const res = await api.get("/auth/me");
    if (res.error) {
      clearTokens();
      setUser(null);
      setIsLoading(false);
      return null;
    }
    setUser(res.data);
    setIsLoading(false);
    return res.data;
  }, []);

  useEffect(() => {
    setAuthExpiredHandler(() => {
      setSessionExpired(true);
      setUser(null);
    });
    setEmailNotVerifiedHandler(() => {
      setUser((prev) => (prev ? { ...prev, is_verified: false } : null));
    });
    loadUser();
    return () => {
      setAuthExpiredHandler(null);
      setEmailNotVerifiedHandler(null);
    };
  }, [loadUser]);

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  const login = async (credentials) => {
    const res = await api.post("/auth/login", credentials);
    if (res.error) return res;
    setSessionExpired(false);
    if (res.data?.access_token) {
      setTokens(res.data.access_token, res.data.refresh_token);
    }
    const loadedUser = await loadUser();
    return { ...res, user: loadedUser };
  };

  const logout = async () => {
    setSessionExpired(false);
    const { refresh } = getTokens();
    await api.post("/auth/logout", refresh ? { refresh_token: refresh } : {});
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        sessionExpired,
        clearSessionExpired,
        login,
        logout,
        refreshUser: loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

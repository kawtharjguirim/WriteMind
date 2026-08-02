"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, UserOut } from "./api";

const TOKEN_STORAGE_KEY = "writemind_token";

interface AuthContextValue {
  user: UserOut | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<void>;
  loginWithToken: (accessToken: string) => Promise<void>;
  updateProfile: (payload: { full_name?: string; default_translate_language?: string }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserOut | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadUser = useCallback(async (accessToken: string) => {
    try {
      const me = await api.me(accessToken);
      setUser(me);
    } catch {
      // token invalide ou expire
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (stored) {
      setToken(stored);
      loadUser(stored).finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [loadUser]);

  const persistToken = async (accessToken: string) => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    setToken(accessToken);
    await loadUser(accessToken);
  };

  const login = async (email: string, password: string) => {
    const { access_token } = await api.login(email, password);
    await persistToken(access_token);
  };

  const register = async (email: string, password: string, fullName: string) => {
    const { access_token } = await api.register(email, password, fullName);
    await persistToken(access_token);
  };

  // Utilise par la page /oauth/callback: le token vient deja du backend
  // (echange de code OAuth termine cote serveur), on n'a plus qu'a le stocker.
  const loginWithToken = async (accessToken: string) => {
    await persistToken(accessToken);
  };

  const updateProfile = async (payload: { full_name?: string; default_translate_language?: string }) => {
    if (!token) return;
    const updated = await api.updateMe(token, payload);
    setUser(updated);
  };

  const logout = () => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, login, register, loginWithToken, updateProfile, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}

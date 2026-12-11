import { useCallback, useEffect, useState } from "react";
import { AuthContext } from "./contexts";
import { authService } from "../services/auth.service";
import { setAccessToken, setOnUnauthorized } from "../services/apiClient";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(clearSession);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const data = await authService.refresh();
        if (!active) return;
        setAccessToken(data.accessToken);
        setUser(data.user);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoadingAuth(false);
      }
    };
    restoreSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data;
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      clearSession();
      localStorage.removeItem("activeWorkspaceId");
    }
  };

  const updateUserState = (nextUser) => setUser(nextUser);

  return (
    <AuthContext.Provider
      value={{
        user,
        loadingAuth,
        login,
        register,
        logout,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

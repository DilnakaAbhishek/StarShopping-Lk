"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { SessionUser, RolePermissions, getPermissions } from "@/types";

interface SystemSettings {
  businessName: string;
  currency: string;
  timezone: string;
  allowNegativeStock: boolean;
  receiptFooter: string | null;
}

interface AuthContextType {
  user: SessionUser | null;
  permissions: RolePermissions | null;
  settings: SystemSettings | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: (reason?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  permissions: null,
  settings: null,
  loading: true,
  refreshUser: async () => {},
  logout: async () => {},
});

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const SESSION_ACTIVE_KEY = "startshopping_session_active";
const LAST_ACTIVE_KEY = "startshopping_last_active";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [permissions, setPermissions] = useState<RolePermissions | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const channelRef = useRef<BroadcastChannel | null>(null);

  const logout = useCallback(
    async (reason?: string) => {
      try {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem(SESSION_ACTIVE_KEY);
          localStorage.removeItem(LAST_ACTIVE_KEY);
          if (channelRef.current) {
            channelRef.current.postMessage({ type: "AUTH_LOGOUT" });
          }
        }
        await fetch("/api/auth/logout", { method: "POST" });
      } catch (e) {
        console.error("Logout error:", e);
      } finally {
        setUser(null);
        setPermissions(null);
        setLoading(false);
        if (reason === "timeout") {
          router.push("/login?reason=timeout");
        } else {
          router.push("/login");
        }
      }
    },
    [router]
  );

  const fetchSession = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          setUser(data.user);
          setPermissions(data.permissions);
          setSettings(data.settings);
          if (typeof window !== "undefined") {
            sessionStorage.setItem(SESSION_ACTIVE_KEY, "true");
            localStorage.setItem(LAST_ACTIVE_KEY, Date.now().toString());
          }
          return true;
        }
      }
      setUser(null);
      setPermissions(null);
      return false;
    } catch {
      setUser(null);
      setPermissions(null);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  // Initialize session and verify browser restart / inactivity
  useEffect(() => {
    let isMounted = true;

    // Set up cross-tab broadcast channel
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const channel = new BroadcastChannel("startshopping_auth_channel");
      channelRef.current = channel;

      channel.onmessage = (event) => {
        if (!isMounted) return;
        if (event.data?.type === "AUTH_LOGOUT") {
          setUser(null);
          setPermissions(null);
          sessionStorage.removeItem(SESSION_ACTIVE_KEY);
          router.push("/login");
        } else if (event.data?.type === "PING_SESSION") {
          // Another tab is asking if anyone is active in this browser session
          if (sessionStorage.getItem(SESSION_ACTIVE_KEY) === "true") {
            channel.postMessage({ type: "PONG_SESSION_ACTIVE" });
          }
        }
      };
    }

    const initAuth = async () => {
      // If we are on /login, we don't force logout or block
      if (pathname === "/login") {
        setLoading(false);
        return;
      }

      // Check if session is active in this tab
      const isSessionActiveInTab = sessionStorage.getItem(SESSION_ACTIVE_KEY) === "true";

      if (!isSessionActiveInTab) {
        // Tab has no active session. Check if another tab is currently active.
        let anotherTabActive = false;
        if (channelRef.current) {
          anotherTabActive = await new Promise<boolean>((resolve) => {
            const timeout = setTimeout(() => resolve(false), 60);
            const handler = (e: MessageEvent) => {
              if (e.data?.type === "PONG_SESSION_ACTIVE") {
                clearTimeout(timeout);
                if (channelRef.current) {
                  channelRef.current.removeEventListener("message", handler);
                }
                resolve(true);
              }
            };
            if (channelRef.current) {
              channelRef.current.addEventListener("message", handler);
              channelRef.current.postMessage({ type: "PING_SESSION" });
            }
          });
        }

        if (anotherTabActive) {
          sessionStorage.setItem(SESSION_ACTIVE_KEY, "true");
        } else {
          // NO other tab is active AND this tab has no session -> browser was closed or restarted!
          // Force logout & redirect directly to /login
          await logout();
          return;
        }
      }

      // Check inactivity timeout
      const lastActiveStr = localStorage.getItem(LAST_ACTIVE_KEY);
      if (lastActiveStr) {
        const lastActiveTime = parseInt(lastActiveStr, 10);
        if (!isNaN(lastActiveTime) && Date.now() - lastActiveTime > INACTIVITY_TIMEOUT_MS) {
          // Inactivity expired (e.g. computer was asleep or inactive for > 30 minutes)
          await logout("timeout");
          return;
        }
      }

      // Fetch user from server
      const ok = await fetchSession();
      if (!ok) {
        sessionStorage.removeItem(SESSION_ACTIVE_KEY);
        router.push("/login");
      }
    };

    initAuth();

    return () => {
      isMounted = false;
      if (channelRef.current) {
        channelRef.current.close();
      }
    };
  }, [pathname, fetchSession, logout, router]);

  // Inactivity tracking when logged in
  useEffect(() => {
    if (!user) return;

    let lastRecorded = Date.now();

    const handleUserActivity = () => {
      const now = Date.now();
      // Throttle localStorage writes to once every 5 seconds
      if (now - lastRecorded > 5000) {
        lastRecorded = now;
        localStorage.setItem(LAST_ACTIVE_KEY, now.toString());
      }
    };

    const checkInactivity = () => {
      const lastActiveStr = localStorage.getItem(LAST_ACTIVE_KEY);
      if (!lastActiveStr) return;
      const lastActiveTime = parseInt(lastActiveStr, 10);
      if (!isNaN(lastActiveTime) && Date.now() - lastActiveTime > INACTIVITY_TIMEOUT_MS) {
        logout("timeout");
      }
    };

    // Activity event listeners
    const events = ["mousedown", "keydown", "touchstart", "scroll", "click"];
    events.forEach((ev) => window.addEventListener(ev, handleUserActivity, { passive: true }));

    // Check periodically every 15 seconds
    const interval = setInterval(checkInactivity, 15000);

    // Also check on tab focus or computer wake-up
    const handleVisibilityOrFocus = () => {
      checkInactivity();
    };
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleUserActivity));
      clearInterval(interval);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [user, logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        settings,
        loading,
        refreshUser: async () => {
          await fetchSession();
        },
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

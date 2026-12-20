"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { firebaseConfigured, getFirebaseAuth } from "@/lib/firebase/client";
import { ensureCustomerProfile } from "@/lib/firebase/profile";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  configured: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readableAuthError(cause: unknown): string {
  const error = cause as { code?: string; message?: string };
  switch (error?.code) {
    case "auth/unauthorized-domain":
      const host = typeof window !== "undefined" ? window.location.hostname : "the current preview hostname";
      return `This website domain (${host}) is not authorized in Firebase Authentication. In Firebase Console → Authentication → Settings → Authorized domains, add this exact hostname: ${host} (without https:// or any path). Then reload this page.`;
    case "auth/operation-not-allowed":
      return "Google sign-in is disabled. Enable Google under Authentication → Sign-in method.";
    case "auth/invalid-api-key":
      return "Firebase rejected the Web App API key. Check the Firebase settings in Vercel environment variables.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google sign-in window. Allow pop-ups for pokhars-store.vercel.app and try again.";
    case "auth/popup-closed-by-user":
      return "The Google sign-in window was closed before sign-in finished.";
    case "auth/cancelled-popup-request":
      return "A Google sign-in window is already open. Finish that window first.";
    case "permission-denied":
    case "firestore/permission-denied":
      return "Google sign-in worked, but Firestore blocked profile access. Please check the published Firestore rules.";
    case "auth/network-request-failed":
      return "A network request failed. Check your connection and try again.";
    default:
      return error?.message || "Google sign-in could not be completed. Please try again.";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseConfigured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    let active = true;
    const unsubscribe = onAuthStateChanged(
      auth,
      async (nextUser) => {
        if (!active) return;
        setUser(nextUser);
        setLoading(false);
        setError(null);

        // Keep profile creation in one place. Doing this here AND in the
        // popup promise caused two first-login writes to race each other.
        if (nextUser) {
          try {
            await ensureCustomerProfile(nextUser);
          } catch (cause) {
            if (active) {
              setError(
                "Google sign-in succeeded, but your customer profile could not sync: " +
                  readableAuthError(cause),
              );
            }
          }
        }
      },
      (authError) => {
        if (!active) return;
        setError(readableAuthError(authError));
        setLoading(false);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      const message = "Firebase project configuration is not connected yet.";
      setError(message);
      throw new Error(message);
    }

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      // Popup avoids the Vercel /__/auth/handler redirect callback loop.
      const result = await signInWithPopup(auth, provider);
      // Auth state listener will create/sync the profile exactly once.
      setUser(result.user);
    } catch (cause) {
      const message = readableAuthError(cause);
      setError(message);
      throw new Error(message);
    }
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    setError(null);
    await firebaseSignOut(auth);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, configured: firebaseConfigured, error, signInWithGoogle, signOut }),
    [user, loading, error, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}

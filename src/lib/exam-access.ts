import { useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { openProvisionalExamAccess } from "./provisional-access.functions";

const accessKey = "paxmed-test-exam-access";
const tokenPattern = /^[a-f0-9]{64}$/u;
const ownerKeyStorage = "paxmed-owner-arch-key";

/** Reads the durable owner key kept in this browser, if it was ever opened here.
 * @returns 64-hex owner key or null.
 */
export function readOwnerArchKey(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  const value = window.localStorage.getItem(ownerKeyStorage);
  return value !== null && tokenPattern.test(value) ? value : null;
}

/** Keeps the owner key in this browser so the direct button opens the arch without a password.
 * @param value 64-hex owner key.
 */
export function rememberOwnerArchKey(value: string): void {
  if (typeof window !== "undefined" && tokenPattern.test(value)) {
    window.localStorage.setItem(ownerKeyStorage, value);
  }
}

type ExamAccess = {
  token: string | null;
  ready: boolean;
  accept: (token: string) => void;
  clear: () => void;
};

/** Removes the tab-scoped exam capability from browser storage. */
export function clearExamAccess(): void {
  if (typeof window !== "undefined") {
    sessionStorage.removeItem(accessKey);
  }
}

/** Keeps only the private access credential for this tab; patient files remain in private Cloud storage.
 * @returns Tab-scoped capability state and setter.
 */
export function useExamAccess(): ExamAccess {
  const location = useLocation();
  const openMemberAccess = useServerFn(openProvisionalExamAccess);
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const accept = useCallback((value: string): void => {
    sessionStorage.setItem(accessKey, value);
    setToken(value);
  }, []);
  const clear = useCallback((): void => {
    clearExamAccess();
    setToken(null);
  }, []);
  useEffect(() => {
    let active = true;
    const fragment = new URLSearchParams(window.location.hash.slice(1)).get("acesso");
    if (fragment !== null && tokenPattern.test(fragment)) {
      rememberOwnerArchKey(fragment);
    }
    const existing = sessionStorage.getItem(accessKey);
    const value =
      fragment !== null && tokenPattern.test(fragment)
        ? fragment
        : existing !== null && tokenPattern.test(existing)
          ? existing
          : readOwnerArchKey();
    if (fragment !== null) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    if (value !== null && tokenPattern.test(value)) {
      sessionStorage.setItem(accessKey, value);
      setToken(value);
      setReady(true);
      return () => {
        active = false;
      };
    }
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session !== null) {
          const result = await openMemberAccess();
          if (active && result.status === "ok" && tokenPattern.test(result.token)) {
            sessionStorage.setItem(accessKey, result.token);
            setToken(result.token);
          }
        }
      } catch {
        // Keep the view usable without an open exam when no provisional session applies.
      } finally {
        if (active) {
          setReady(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [location.hash, openMemberAccess]);
  return {
    token,
    ready,
    accept,
    clear,
  };
}

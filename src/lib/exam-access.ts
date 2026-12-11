import { useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";

const accessKey = "paxmed-test-exam-access";

type ExamAccess = { token: string | null; ready: boolean; accept: (token: string) => void };

/** Keeps only the private access credential for this tab; patient files remain in private Cloud storage.
 * @returns Tab-scoped capability state and setter.
 */
export function useExamAccess(): ExamAccess {
  const location = useLocation();
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1)).get("acesso");
    const existing = sessionStorage.getItem(accessKey);
    const value = fragment !== null && /^[a-f0-9]{64}$/u.test(fragment) ? fragment : existing;
    if (value !== null && /^[a-f0-9]{64}$/u.test(value)) {
      sessionStorage.setItem(accessKey, value);
      setToken(value);
    }
    if (fragment !== null) { history.replaceState(null, "", window.location.pathname + window.location.search); }
    setReady(true);
  }, [location.hash]);
  return { token, ready, accept: (value) => { sessionStorage.setItem(accessKey, value); setToken(value); } };
}

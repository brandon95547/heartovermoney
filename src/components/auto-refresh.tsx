"use client";

// Fetches the page's data again every few seconds, and as soon as the tab is looked at again,
// without reloading: what someone has open or typed stays put. Nothing is fetched while the tab
// is hidden. `seconds: null` turns it off.
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function AutoRefresh({ seconds }: { seconds: number | null }) {
  const router = useRouter();
  useEffect(() => {
    if (seconds === null) return;
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const id = setInterval(refresh, seconds * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", refresh); };
  }, [seconds, router]);
  return null;
}

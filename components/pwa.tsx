"use client";
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "mizania-install-hint";

/** Registers the service worker. Production only, so it never caches dev builds. */
export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

/**
 * A small card that shows how to put Mizania on the home screen.
 * Android and desktop Chrome get an Install button. iPhone gets the Share → Add to Home Screen steps.
 * Hidden once installed, or after you close it.
 */
export function InstallHint() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(KEY) === "closed";
    } catch {}
    if (standalone || dismissed) return;
    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
    if (isIos) {
      setIos(true);
      setHidden(false);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
      setHidden(false);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function close() {
    setHidden(true);
    try {
      localStorage.setItem(KEY, "closed");
    } catch {}
  }

  if (hidden) return null;
  return (
    <div className="mb-8 flex items-start gap-3 rounded-2xl border border-line bg-white p-4 text-sm text-ink shadow-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" className="h-10 w-10 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Put Mizania on your home screen</p>
        {ios ? (
          <p className="mt-0.5 text-muted">
            In Safari, tap <Share className="inline h-4 w-4 align-[-3px]" aria-label="Share" /> then <strong>Add to Home Screen</strong>. It opens full screen, like an app.
          </p>
        ) : (
          <>
            <p className="mt-0.5 text-muted">It opens full screen, like an app, with Scan one tap away.</p>
            <button
              type="button"
              onClick={async () => {
                if (!prompt) return;
                await prompt.prompt();
                const { outcome } = await prompt.userChoice;
                if (outcome === "accepted") setHidden(true);
                setPrompt(null);
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 font-semibold text-white hover:bg-ink-700"
            >
              <Download className="h-4 w-4" aria-hidden /> Install
            </button>
          </>
        )}
      </div>
      <button type="button" onClick={close} aria-label="Close" className="grid h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-ink">
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

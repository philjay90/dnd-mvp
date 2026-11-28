"use client";

import { useEffect, useState } from "react";

const KEY = "hint-home-screen-dismissed";

/**
 * A one-time tip for iPhone/iPad Safari: saving the game to the home screen
 * opens it full screen. Hidden once dismissed, when already running from the
 * home screen, and on every other browser.
 */
export function HomeScreenHint() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
    const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    const standalone = (navigator as Navigator & { standalone?: boolean }).standalone || window.matchMedia("(display-mode: standalone)").matches;
    let dismissed = false;
    try { dismissed = localStorage.getItem(KEY) === "1"; } catch { /* storage blocked: show it, harmless */ }
    setShow(ios && safari && !standalone && !dismissed);
  }, []);
  if (!show) return null;
  return (
    <div className="hint-box" role="note">
      <span>
        For full screen, tap <b>Share</b>, then <b>Add to Home Screen</b>, and open the game from there.
      </span>
      <button
        type="button"
        className="linkbtn hint-close"
        aria-label="Dismiss tip"
        onClick={() => {
          try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ }
          setShow(false);
        }}
      >
        Got it
      </button>
    </div>
  );
}

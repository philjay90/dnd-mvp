import type { ReactNode } from "react";

/**
 * The fixed spot at the bottom of the text box for a screen's main buttons
 * and Back. It sits at the bottom of the screen even when the page is short,
 * and stays in reach while a long page scrolls. Put it last inside <Screen>.
 */
export function BottomBar({ children }: { children: ReactNode }) {
  return <div className="bottombar">{children}</div>;
}

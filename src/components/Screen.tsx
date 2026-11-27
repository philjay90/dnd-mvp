import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/login/actions";

/**
 * The one screen layout used everywhere: pixel-art banner on top, a title bar
 * with the location, status and the global MENU, then the text box.
 *
 * banner="full" shows the whole scene (adventure screens); "slim" shows a
 * short strip so menu screens fit on one phone screen.
 */
export function Screen({
  art = "/art/tavern.png",
  artAlt = "",
  banner = "slim",
  title,
  status,
  menu = true,
  children,
}: {
  art?: string | null;
  artAlt?: string;
  banner?: "full" | "slim";
  title: string;
  status?: string;
  /** Show the global menu. Off for signed-out and loading screens. */
  menu?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="crt">
      <div className="monitor">
        {art && (
          <div className={`banner ${banner}`}>
            {/* Pixel art is tiny (192x144); the browser scales it up without smoothing. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={art} alt={artAlt} width={192} height={144} />
          </div>
        )}
        <div className="titlebar">
          <span className="t-title">{title}</span>
          {status && <span className="t-status">{status}</span>}
          {menu && <GlobalMenu />}
        </div>
        <div className="panel">{children}</div>
      </div>
    </main>
  );
}

/** Opens a boxed menu over the screen. Plain HTML, so it works before scripts load. */
function GlobalMenu() {
  return (
    <details className="gmenu">
      <summary>MENU</summary>
      <nav className="gmenu-box" aria-label="Main menu">
        <Link href="/">Tavern</Link>
        <Link href="/#characters">My characters</Link>
        <Link href="/#parties">My parties</Link>
        <Link href="/characters/new">New character</Link>
        <Link href="/parties/new">New party</Link>
        <Link href="/join">Join a party</Link>
        <form action={signOut}>
          <button type="submit">Sign out</button>
        </form>
      </nav>
    </details>
  );
}

/** A numbered menu of links (navigation only; choices use <Pick>). */
export function Choices({ children }: { children: ReactNode }) {
  return <ol className="choices">{children}</ol>;
}

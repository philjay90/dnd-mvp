import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import type { MusicTheme } from "@/engine/music";
import { MusicCue, MusicVolume } from "./Music";
import { HeadHeight } from "./HeadHeight";

/**
 * The one screen layout used everywhere: pixel-art banner on top, a title bar
 * with the location, status and the global MENU, then the text box.
 *
 * The art is always shown full size and never covered. `overlay` (dice,
 * turn results, party status) takes the place of the text box while it is
 * open, so its buttons sit low on the screen, within thumb reach.
 */
export function Screen({
  art = "/art/bar.png",
  artAlt = "",
  title,
  status,
  menu = true,
  menuItems = [],
  overlay,
  artFit = "cover",
  artContent,
  music,
  children,
}: {
  art?: string | null;
  artAlt?: string;
  title: string;
  status?: string;
  /** Show the global menu. Off for signed-out and loading screens. */
  menu?: boolean;
  /** Extra menu entries for this screen (e.g. Party status), listed first. */
  menuItems?: { href: string; label: string }[];
  overlay?: ReactNode;
  /** "contain" shows a non-4:3 picture (a square portrait) whole, with black bars. */
  artFit?: "cover" | "contain";
  /** Something to show in the art window instead of a picture (e.g. "painting..."). */
  artContent?: ReactNode;
  /**
   * Background music theme. Screens with the menu default to the public
   * theme; screens without it (sign-in, loading) leave the music as it is.
   */
  music?: MusicTheme;
  children: ReactNode;
}) {
  const theme = music ?? (menu ? "public" : undefined);
  return (
    <main className="crt">
      {theme && <MusicCue theme={theme} />}
      <div className="monitor">
        {/* The art and title bar stay pinned at the top; the text box scrolls underneath. */}
        <div className="head">
        {artContent ? (
          <div className="banner">
            <div className="art-fill">{artContent}</div>
          </div>
        ) : art ? (
          <div className={`banner${artFit === "contain" ? " contain" : ""}`}>
            {/* Pixel art is tiny (192x144); the browser scales it up without smoothing. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={art} alt={artAlt} width={192} height={144} />
          </div>
        ) : null}
        <div className="titlebar">
          <span className="t-title">{title}</span>
          {status && <span className="t-status">{status}</span>}
          {menu && <GlobalMenu items={menuItems} />}
        </div>
        </div>
        <HeadHeight />
        <div className={`panel${overlay ? " panel-modal" : ""}`}>{overlay ?? children}</div>
      </div>
    </main>
  );
}

/** Opens a boxed menu over the screen. Plain HTML, so it works before scripts load. */
function GlobalMenu({ items }: { items: { href: string; label: string }[] }) {
  return (
    <details className="gmenu">
      <summary>MENU</summary>
      <nav className="gmenu-box" aria-label="Main menu">
        {items.map((i) => (
          <Link key={i.href} href={i.href} className="gmenu-hi">
            {i.label}
          </Link>
        ))}
        <Link href="/">The bar</Link>
        <Link href="/#characters">My characters</Link>
        <Link href="/#parties">My parties</Link>
        <Link href="/join">Join a party</Link>
        <MusicVolume />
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

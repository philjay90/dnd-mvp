import type { ReactNode } from "react";

/**
 * The one screen layout used everywhere: pixel-art banner on top, a title bar
 * with the location and turn counter, then the text panel.
 */
export function Screen({
  art = "/art/tavern.png",
  artAlt = "",
  title,
  status,
  children,
}: {
  art?: string | null;
  artAlt?: string;
  title: string;
  status?: string;
  children: ReactNode;
}) {
  return (
    <main className="crt">
      <div className="monitor">
        {art && (
          <div className="banner">
            {/* Pixel art is tiny (192x144); the browser scales it up without smoothing. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={art} alt={artAlt} width={192} height={144} />
          </div>
        )}
        <div className="titlebar">
          <span>{title}</span>
          {status && <span>{status}</span>}
        </div>
        <div className="panel">{children}</div>
      </div>
    </main>
  );
}

/** A numbered menu of choices, the core interaction of the game. */
export function Choices({ children }: { children: ReactNode }) {
  return <ol className="choices">{children}</ol>;
}

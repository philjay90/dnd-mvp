/** A character's pixel-art portrait, or a class-coloured placeholder. */
export function Portrait({
  url,
  name,
  classId,
  size = 48,
  painting = false,
}: {
  url?: string | null;
  name: string;
  classId: string;
  size?: number;
  painting?: boolean;
}) {
  const style = { width: size, height: size };
  if (url && !painting) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`portrait cls-border-${classId}`} src={url} alt={`${name}'s portrait`} width={96} height={96} style={style} />;
  }
  return (
    <span className={`portrait placeholder cls-${classId} cls-border-${classId}`} style={style} aria-label={painting ? "Portrait being painted" : `${name}`}>
      {painting ? <span className="blink">...</span> : name.slice(0, 1).toUpperCase()}
    </span>
  );
}

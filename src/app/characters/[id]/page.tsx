import Link from "next/link";
import { notFound } from "next/navigation";
import { Screen } from "@/components/Screen";
import { SheetView } from "@/components/SheetView";
import { LookPicker } from "@/components/LookPicker";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { cleanLook } from "@/engine/looks";
import { requireUser } from "@/lib/auth";
import { nextPortraitAt, PORTRAIT_COOLDOWN_DAYS } from "@/lib/portraits";
import { deleteCharacter, repaintPortrait } from "../actions";

export const dynamic = "force-dynamic";
// Painting a portrait runs in the background after the page responds.
export const maxDuration = 300;

export default async function CharacterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { id } = await params;
  const { e } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("characters")
    .select("id, owner_id, choices, scars, portrait_url, portrait_status, portrait_updated_at, portraits_day, portraits_today")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const choices = data.choices as CharacterChoices;
  const sheet = buildCharacter(choices);
  const mine = data.owner_id === user.id;
  const painting =
    data.portrait_status === "painting" && Date.now() - new Date(data.portrait_updated_at ?? 0).getTime() < 5 * 60 * 1000;
  const next = painting ? null : nextPortraitAt(data);
  // The art window shows this character's saved portrait. It is only ever
  // painted when the player asks (or on creation), never when the page opens.
  const showPortrait = !!data.portrait_url && !painting;
  return (
    <Screen
      art={showPortrait ? data.portrait_url : null}
      artAlt={`${sheet.name}'s portrait`}
      artFit="contain"
      artContent={
        showPortrait ? undefined : (
          <>
            <span className={`big-initial cls-${sheet.classId}`}>{painting ? "" : sheet.name.slice(0, 1).toUpperCase()}</span>
            <span className={painting ? "ok blink" : "dim"}>{painting ? "Painting the portrait..." : "No portrait yet"}</span>
          </>
        )
      }
      title={sheet.name}
      status={`LV ${sheet.level}`}
    >
      {painting && <meta httpEquiv="refresh" content="8" />}
      {data.portrait_status === "failed" && !painting && <p className="error">The last portrait didn&apos;t come out. Try again below.</p>}
      {e && <p className="error" role="alert">{e}</p>}
      <SheetView sheet={sheet} scars={data.scars} />
      {mine && (
        <details className="section">
          <summary>
            Change your look and repaint
            {next ? ` (next one ${next.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })})` : ""}
          </summary>
          {next ? (
            <p className="dim">
              A character can get a new portrait once every {PORTRAIT_COOLDOWN_DAYS} days. You can change the look again on{" "}
              {next.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}.
            </p>
          ) : (
            <LookPicker
              initial={cleanLook(choices.look, choices)}
              confirm={data.portrait_url ? "Repaint my portrait" : "Paint my portrait"}
              action={repaintPortrait.bind(null, data.id)}
              note={`After this, the next new portrait is ${PORTRAIT_COOLDOWN_DAYS} days away.`}
            />
          )}
        </details>
      )}
      <div className="row">
        <Link className="btn" href="/">Back to the tavern</Link>
        {mine && (
          <details>
            <summary className="link">Retire this character</summary>
            <form action={deleteCharacter.bind(null, data.id)}>
              <button className="linkbtn" type="submit">Yes, delete {sheet.name} forever</button>
            </form>
          </details>
        )}
      </div>
    </Screen>
  );
}

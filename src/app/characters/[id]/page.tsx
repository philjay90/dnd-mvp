import Link from "next/link";
import { notFound } from "next/navigation";
import { Screen } from "@/components/Screen";
import { SheetView } from "@/components/SheetView";
import { Portrait } from "@/components/Portrait";
import { LookPicker } from "@/components/LookPicker";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { cleanLook } from "@/engine/looks";
import { requireUser } from "@/lib/auth";
import { PORTRAITS_PER_CHARACTER_PER_DAY } from "@/lib/portraits";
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
  const today = new Date().toISOString().slice(0, 10);
  const left = PORTRAITS_PER_CHARACTER_PER_DAY - (data.portraits_day === today ? data.portraits_today : 0);
  return (
    <Screen art="/art/dungeon.png" title={sheet.name} status={`LV ${sheet.level}`}>
      {painting && <meta httpEquiv="refresh" content="8" />}
      <div className="sheet-head">
        <Portrait url={data.portrait_url} name={sheet.name} classId={sheet.classId} size={96} painting={painting} />
        <div>
          {painting && <p className="ok blink">Painting your portrait...</p>}
          {data.portrait_status === "failed" && !painting && <p className="error">The last portrait didn&apos;t come out. Try again below.</p>}
          {e && <p className="error" role="alert">{e}</p>}
        </div>
      </div>
      <SheetView sheet={sheet} scars={data.scars} />
      {mine && (
        <details className="section">
          <summary>Change your look and repaint ({Math.max(0, left)} left today)</summary>
          <LookPicker
            initial={cleanLook(choices.look, choices)}
            confirm={data.portrait_url ? "Repaint my portrait" : "Paint my portrait"}
            action={repaintPortrait.bind(null, data.id)}
          />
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

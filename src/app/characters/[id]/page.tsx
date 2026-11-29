import Link from "next/link";
import { notFound } from "next/navigation";
import { Screen } from "@/components/Screen";
import { SheetView } from "@/components/SheetView";
import { LookPicker } from "@/components/LookPicker";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { cleanLook } from "@/engine/looks";
import { requireUser } from "@/lib/auth";
import { nextRepaintAt, REPAINT_COOLDOWN_HOURS } from "@/lib/portraits";
import { deleteCharacter, goAshore, repaintPortrait } from "../actions";
import { activeTutorial } from "@/lib/tutorial";
import { ConfirmButton } from "@/components/ConfirmButton";
import { BottomBar } from "@/components/BottomBar";
import { inAdventure, loadHome } from "@/lib/lowtide";
import { BEACON, BOAT_HOURS, PACK_SIZE } from "@/engine/lowtide";
import { catchBoats, pressBeacon } from "../lowtide-actions";
import { redirect } from "next/navigation";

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
    .select("id, owner_id, choices, scars, portrait_url, portrait_status, portrait_updated_at, last_repaint_at, ashore")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const mine = data.owner_id === user.id;
  // Where the character is, their pack, and the beacon (owner only).
  const home = mine ? await loadHome(id, user.id) : null;
  if (home?.arrived) redirect(`/characters/${id}/low-tide`);
  const ch = home?.ch;
  const busy = ch && ch.where !== "tutorial" ? await inAdventure(id) : false;
  const beacon = !!ch?.lowTide.flags.includes(BEACON);
  const choices = data.choices as CharacterChoices;
  const sheet = buildCharacter(choices);
  const painting =
    data.portrait_status === "painting" && Date.now() - new Date(data.portrait_updated_at ?? 0).getTime() < 5 * 60 * 1000;
  const firstTry = !data.portrait_url && !data.last_repaint_at;
  const next = painting || firstTry ? null : nextRepaintAt(data);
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
      {mine && !data.ashore && (
        <p>{sheet.name} is still out at the Low Tide, a mile offshore. Reach the shore to join a party.</p>
      )}
      {ch && ch.where !== "tutorial" && (
        <>
          <p>
            {ch.where === "low_tide"
              ? `${sheet.name} is aboard the Low Tide.`
              : ch.where === "boat"
                ? `${sheet.name} is on the fishing boats back to the Low Tide, arriving in ${hoursUntil(new Date(ch.boat_eta!))}.`
                : busy
                  ? `${sheet.name} is ashore, out on an adventure.`
                  : `${sheet.name} is ashore.`}
          </p>
          <details className="section">
            <summary>
              Pack ({ch.pack.length}/{PACK_SIZE}){beacon ? " and beacon tag" : ""}
            </summary>
            {beacon && (
              <p>
                <b>Beacon tag</b>: <span className="dim">a little white tag with its number scratched off. Press it ashore, between adventures, and the Low Tide&apos;s drone flies you back.</span>
              </p>
            )}
            {busy && ch.pack.length === 0 ? (
              <p className="dim">Your pack is with you on the adventure (see the Kit tab there).</p>
            ) : ch.pack.length ? (
              <ul className="done-list">
                {ch.pack.map((it, k) => (
                  <li key={k}>
                    <b>{it.name}</b>: <span className="dim">{it.text}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dim">Empty. Things you find and don&apos;t use on an adventure come home in here.</p>
            )}
          </details>
        </>
      )}
      <SheetView sheet={sheet} scars={data.scars} />
      {mine && (
        <details className="section">
          <summary>
            Change your look and repaint
            {next ? ` (next one in ${hoursUntil(next)})` : ""}
          </summary>
          {next ? (
            <p className="dim">
              Each character can be repainted once every {REPAINT_COOLDOWN_HOURS} hours. Next one in{" "}
              {hoursUntil(next)}.
            </p>
          ) : (
            <LookPicker
              initial={cleanLook(choices.look, choices)}
              confirm={data.portrait_url ? "Repaint my portrait" : "Paint my portrait"}
              action={repaintPortrait.bind(null, data.id)}
              note={firstTry ? "This one is free." : `After this, this character's next repaint is ${REPAINT_COOLDOWN_HOURS} hours away.`}
            />
          )}
        </details>
      )}
      <BottomBar>
        {mine && !data.ashore && (
          <form action={goAshore.bind(null, data.id)}>
            <button className="btn" type="submit">{(await activeTutorial(data.id)) ? "Continue to shore" : "Head for shore"}</button>
          </form>
        )}
        {ch?.where === "low_tide" && (
          <Link className="btn" href={`/characters/${id}/low-tide`}>Go to the Low Tide</Link>
        )}
        {ch && (ch.where === "ashore" || ch.where === "boat") && !busy && beacon && (
          <ConfirmButton action={pressBeacon.bind(null, id)} label="Press the beacon tag" armedLabel="Tap again to call the drone" pendingText="Calling..." wide />
        )}
        {ch?.where === "ashore" && !busy && (
          <ConfirmButton
            action={catchBoats.bind(null, id)}
            label={`Catch the fishing boats to the Low Tide (${BOAT_HOURS} hours)`}
            armedLabel={`Tap again to sail. Back aboard in ${BOAT_HOURS} hours`}
            pendingText="Boarding..."
            wide
          />
        )}
        <div className="bar-row">
          <Link className="link" href="/">&lt; Back</Link>
          {mine && (
            <ConfirmButton
              action={deleteCharacter.bind(null, data.id)}
              label="Retire"
              armedLabel={`Tap again to delete ${sheet.name} forever`}
              pendingText="Retiring..."
            />
          )}
        </div>
      </BottomBar>
    </Screen>
  );
}

function hoursUntil(d: Date): string {
  const h = Math.ceil((d.getTime() - Date.now()) / 3600000);
  return `${h} hour${h === 1 ? "" : "s"}`;
}

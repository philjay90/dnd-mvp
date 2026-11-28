import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Choices, Screen } from "@/components/Screen";
import { ConfirmButton } from "@/components/ConfirmButton";
import { BottomBar } from "@/components/BottomBar";
import { SubmitButton } from "@/components/SubmitButton";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { requireUser } from "@/lib/auth";
import { COMPANIONS, companionPortrait, getCompanion, PERSONALITY_TEXT } from "@/engine/companions";
import { Portrait } from "@/components/Portrait";
import { beginChosen, requestAdventure } from "../../adventures/actions";
import { MODULES } from "@/engine/modules/dead-signal";
import { Pick } from "@/components/Pick";
import { addCompanions, chooseCharacterFrom, dismissCompanion, leaveParty } from "../actions";

export const dynamic = "force-dynamic";
// Writing an AI adventure runs in the background after the page responds.
export const maxDuration = 300;

export default async function PartyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { id } = await params;
  const { e } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data: party } = await supabase.from("parties").select("id, name, invite_code, solo").eq("id", id).maybeSingle();
  if (!party) notFound();
  // A hidden one-person party only holds a character's get-to-shore tutorial.
  if (party.solo) redirect("/");

  const { data: members } = await supabase
    .from("party_members")
    .select("user_id, character_id, joined_at, profiles(display_name), characters(name, choices, portrait_url)")
    .eq("party_id", id)
    .order("joined_at");
  const { data: allMine } = await supabase.from("characters").select("id, name, ashore").eq("owner_id", user.id).order("created_at");
  // Only characters who have made it ashore (finished the tutorial) can join a party.
  const myChars = (allMine ?? []).filter((c) => c.ashore);
  const atSea = (allMine ?? []).filter((c) => !c.ashore);

  const { data: compRows } = await supabase
    .from("party_companions")
    .select("companion_id")
    .eq("party_id", id)
    .order("added_at");
  const companions = (compRows ?? []).map((r) => getCompanion(r.companion_id)).filter((c) => !!c);

  const { data: adventures } = await supabase
    .from("adventures")
    .select("id, module_id, status, turn, state, title:module->>title")
    .eq("party_id", id)
    .order("created_at", { ascending: false })
    .limit(5);
  const active = adventures?.find((a) => a.status === "active");
  const { data: draft } = await supabase
    .from("adventure_drafts")
    .select("id, status, title, blurb, error, updated_at")
    .eq("party_id", id)
    .neq("status", "used")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const draftBusy =
    !!draft && ["queued", "writing", "painting"].includes(draft.status) && Date.now() - new Date(draft.updated_at).getTime() < 10 * 60 * 1000;
  const allReady = (members ?? []).every((m) => m.character_id);

  const me = members?.find((m) => m.user_id === user.id);
  const seats = (members?.length ?? 0) + companions.length;
  const available = COMPANIONS.filter((c) => !companions.some((x) => x.id === c.id));

  const past = adventures?.filter((a) => a.status === "finished") ?? [];
  const companionPick = seats < 4 && available.length > 0 && (
    <Pick
      multiple
      layout="grid"
      max={4 - seats}
      name="companion"
      action={addCompanions.bind(null, party.id)}
      confirm="Add {n} companion{s}"
      empty="Tick companions to add"
      pendingText="Adding..."
      note="That fills every empty seat. Untick one to swap."
      options={available.map((c) => {
        const s = buildCharacter(c.choices);
        return { id: c.id, title: s.name, sub: `${s.species.name} ${s.className}. ${c.bio} ${PERSONALITY_TEXT[c.personality]}` };
      })}
    />
  );
  const characterPick =
    myChars && myChars.length > 0 ? (
      <Pick
        name="character"
        action={chooseCharacterFrom.bind(null, party.id)}
        initial={me?.character_id ? [me.character_id] : []}
        confirm="Bring this character"
        empty="Tick a character"
        options={myChars.map((c) => ({ id: c.id, title: c.name }))}
      />
    ) : (
      <p>
        {atSea.length ? (
          <>
            <Link className="link" href={`/characters/${atSea[0].id}`}>{atSea[0].name}</Link> is still out at the Low Tide. Get them ashore first.
          </>
        ) : (
          <Link className="link" href="/characters/new">Create a character first</Link>
        )}
      </p>
    );

  return (
    <Screen art="/art/bar.png" title={party.name} status={`${seats}/4`}>
      <p className="line">
        Invite code: <span className="code">{party.invite_code}</span>
      </p>

      <h2>The adventure</h2>
      {e && <p className="error" role="alert">{e === "characters" ? "Everyone needs to bring a character first." : e}</p>}
      {active ? (
        <Choices>
          <li><Link href={`/adventures/${active.id}`}>Continue: {active.title ?? "Adventure"} (turn {active.turn})</Link></li>
        </Choices>
      ) : allReady ? (
        <>
          {draftBusy && (
            <>
              <meta httpEquiv="refresh" content="15" />
              <p className="ok">
                {draft!.status === "painting"
                  ? `Painting the scenes for "${draft!.title}"...`
                  : "The storyteller is writing your adventure. This takes a few minutes; this page refreshes itself."}
              </p>
            </>
          )}
          {(draft?.status === "failed" || (draft && !draftBusy && ["queued", "writing", "painting"].includes(draft.status))) && (
            <p className="error">The last attempt to write an adventure failed{draft.error ? `: ${draft.error}` : "."} You can try again.</p>
          )}
          <Pick
            name="adventure"
            action={beginChosen.bind(null, party.id)}
            initial={draft?.status === "ready" ? [`draft:${draft.id}`] : []}
            confirm="Begin the adventure"
            empty="Tick an adventure"
            options={[
              ...(draft?.status === "ready"
                ? [{ id: `draft:${draft.id}`, title: draft.title, sub: `${draft.blurb} (new, written by AI)` }]
                : []),
              ...MODULES.map((m) => ({ id: `module:${m.id}`, title: m.title, sub: m.blurb })),
            ]}
          />
          {!draftBusy && (
            <details className="section">
              <summary>Ask the AI to write a new adventure</summary>
              <form action={requestAdventure.bind(null, party.id)}>
                <label htmlFor="premise">Give it an idea, or leave blank to be surprised.</label>
                <textarea id="premise" name="premise" maxLength={400} rows={2} placeholder="e.g. a heist in a floating wizard market" />
                <SubmitButton className="btn" pendingText="Sending to the storyteller...">Write us a new adventure</SubmitButton>
              </form>
            </details>
          )}
        </>
      ) : (
        <p className="dim">Once everyone at the table has brought a character, you can begin.</p>
      )}

      <h2>At the table</h2>
      {members?.map((m) => {
        const prof = one(m.profiles) as { display_name: string } | null;
        const ch = one(m.characters) as { name: string; choices: CharacterChoices; portrait_url: string | null } | null;
        const s = ch ? buildCharacter(ch.choices) : null;
        return (
          <p className="who-row" key={m.user_id}>
            {s ? <Portrait url={ch!.portrait_url} name={s.name} classId={s.classId} size={40} /> : null}
            <span>
            {prof?.display_name ?? "?"}:{" "}
            {m.character_id && s ? (
              <Link className={`link cls-${s.classId}`} href={`/characters/${m.character_id}`}>
                {s.name}, {s.species.name} {s.className}
              </Link>
            ) : (
              <span className="dim">no character yet</span>
            )}
            </span>
          </p>
        );
      })}
      {companions.map((c) => {
        const s = buildCharacter(c.choices);
        return (
          <div className="who-row" key={c.id}>
            <Portrait url={companionPortrait(c.id)} name={s.name} classId={s.classId} size={40} />
            <span className="dim">AI:</span> <span className={`cls-${s.classId}`}>{s.name}, {s.species.name} {s.className}</span>{" "}
            <ConfirmButton action={dismissCompanion.bind(null, party.id, c.id)} label="dismiss" armedLabel={`Tap again to dismiss ${s.name}`} pendingText="..." />
          </div>
        );
      })}
      {seats < 4 && <p className="line dim">{4 - seats} empty seat{4 - seats === 1 ? "" : "s"}. Share the invite code, or add AI companions.</p>}

      {me?.character_id ? (
        <details className="section">
          <summary>Change your character</summary>
          {characterPick}
        </details>
      ) : (
        <>
          <h2>Bring a character</h2>
          {characterPick}
        </>
      )}

      {companionPick && (
        <details className="section" open={seats === (members?.length ?? 0) && seats === 1}>
          <summary>Add AI companions</summary>
          <p className="dim line">They play by their personality and step aside if a friend joins.</p>
          {companionPick}
        </details>
      )}

      {past.length > 0 && (
        <details className="section">
          <summary>Past adventures ({past.length})</summary>
          {past.map((a) => (
            <p className="line" key={a.id}>
              <Link className="link" href={`/adventures/${a.id}`}>{a.title ?? "Adventure"}</Link>{" "}
              <span className="dim">({(a.state as { ending?: string }).ending ?? "ended"})</span>
            </p>
          ))}
        </details>
      )}

      <BottomBar>
        <div className="bar-row">
          <Link className="link" href="/">&lt; Back to the bar</Link>
          <ConfirmButton action={leaveParty.bind(null, party.id)} label="Leave party" armedLabel={`Tap again to leave ${party.name}`} pendingText="Leaving..." />
        </div>
      </BottomBar>
    </Screen>
  );
}

function one<T>(v: T | T[] | null): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

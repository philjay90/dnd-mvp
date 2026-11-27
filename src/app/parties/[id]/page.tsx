import Link from "next/link";
import { notFound } from "next/navigation";
import { Choices, Screen } from "@/components/Screen";
import { SubmitButton } from "@/components/SubmitButton";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { requireUser } from "@/lib/auth";
import { COMPANIONS, getCompanion, PERSONALITY_TEXT } from "@/engine/companions";
import { beginAdventure, beginDraft, requestAdventure } from "../../adventures/actions";
import { MODULES } from "@/engine/modules/drowned-bell";
import { addCompanion, chooseCharacter, dismissCompanion, leaveParty } from "../actions";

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
  const { data: party } = await supabase.from("parties").select("id, name, invite_code").eq("id", id).maybeSingle();
  if (!party) notFound();

  const { data: members } = await supabase
    .from("party_members")
    .select("user_id, character_id, joined_at, profiles(display_name), characters(name, choices)")
    .eq("party_id", id)
    .order("joined_at");
  const { data: myChars } = await supabase.from("characters").select("id, name").eq("owner_id", user.id).order("created_at");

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

  return (
    <Screen art="/art/tavern.png" title={party.name} status={`${seats}/4`}>
      <p>Invite friends with this code:</p>
      <p className="code">{party.invite_code}</p>
      <p className="dim">They sign up, choose &quot;Join a friend&apos;s party&quot;, and type it in.</p>

      <h2>Around the table</h2>
      {members?.map((m) => {
        const prof = one(m.profiles) as { display_name: string } | null;
        const ch = one(m.characters) as { name: string; choices: CharacterChoices } | null;
        let desc = "No character chosen yet";
        if (ch) {
          const s = buildCharacter(ch.choices);
          desc = `${s.name}, ${s.species.name} ${s.className} (HP ${s.maxHp}, AC ${s.ac})`;
        }
        return (
          <p className="feature" key={m.user_id}>
            <b>{prof?.display_name ?? "?"}</b>: {m.character_id && ch ? <Link className="link" href={`/characters/${m.character_id}`}>{desc}</Link> : <span className="dim">{desc}</span>}
          </p>
        );
      })}

      {companions.map((c) => {
        const s = buildCharacter(c.choices);
        return (
          <div className="feature" key={c.id}>
            <b>{s.name}</b> <span className="dim">(AI companion)</span>: {s.species.name} {s.className} (HP {s.maxHp}, AC {s.ac}).{" "}
            <span className="dim">{PERSONALITY_TEXT[c.personality]}</span>{" "}
            <form action={dismissCompanion.bind(null, party.id, c.id)} style={{ display: "inline" }}>
              <SubmitButton className="linkbtn" pendingText="...">Dismiss</SubmitButton>
            </form>
          </div>
        );
      })}

      {seats < 4 && available.length > 0 && (
        <>
          <h2>Fill a seat with an AI companion</h2>
          <p className="dim">{4 - seats} empty seat{4 - seats === 1 ? "" : "s"}. Companions play by their personality and step aside if a friend joins.</p>
          <Choices>
            {available.map((c) => {
              const s = buildCharacter(c.choices);
              return (
                <li key={c.id}>
                  <form action={addCompanion.bind(null, party.id, c.id)} style={{ display: "contents" }}>
                    <SubmitButton pendingText="Working...">
                      <span>
                        {s.name}, {s.species.name} {s.className}
                        <span className="sub">{c.bio}</span>
                      </span>
                    </SubmitButton>
                  </form>
                </li>
              );
            })}
          </Choices>
        </>
      )}

      <h2>Bring a character</h2>
      {myChars && myChars.length > 0 ? (
        <Choices>
          {myChars.map((c) => (
            <li key={c.id}>
              <form action={chooseCharacter.bind(null, party.id, c.id)} style={{ display: "contents" }}>
                <button type="submit" aria-pressed={me?.character_id === c.id}>
                  {c.name}{me?.character_id === c.id ? " (chosen)" : ""}
                </button>
              </form>
            </li>
          ))}
        </Choices>
      ) : (
        <p><Link className="link" href="/characters/new">Create a character first</Link></p>
      )}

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
        {draft?.status === "ready" && (
          <Choices>
            <li>
              <form action={beginDraft.bind(null, party.id, draft.id)} style={{ display: "contents" }}>
                <SubmitButton pendingText="Working...">
                  <span>Begin: {draft.title}<span className="sub">{draft.blurb} (new, written by AI)</span></span>
                </SubmitButton>
              </form>
            </li>
          </Choices>
        )}
        {(draft?.status === "failed" || (draft && !draftBusy && ["queued", "writing", "painting"].includes(draft.status))) && (
          <p className="error">The last attempt to write an adventure failed{draft.error ? `: ${draft.error}` : "."} You can try again.</p>
        )}
        {!draftBusy && (
          <form action={requestAdventure.bind(null, party.id)}>
            <label htmlFor="premise">Want a brand-new adventure? Give the AI an idea, or leave it blank to be surprised.</label>
            <textarea id="premise" name="premise" maxLength={400} rows={3} placeholder="e.g. a heist in a floating wizard market" />
            <SubmitButton className="btn" pendingText="Sending to the storyteller...">Write us a new adventure</SubmitButton>
          </form>
        )}
        <h2>Or play a ready-made one</h2>
        <Choices>
          {MODULES.map((m) => (
            <li key={m.id}>
              <form action={beginAdventure.bind(null, party.id, m.id)} style={{ display: "contents" }}>
                <SubmitButton pendingText="Working...">
                  <span>Begin: {m.title}<span className="sub">{m.blurb}</span></span>
                </SubmitButton>
              </form>
            </li>
          ))}
        </Choices>
        </>
      ) : (
        <p className="dim">Once everyone at the table has brought a character, you can begin.</p>
      )}
      {adventures?.filter((a) => a.status === "finished").map((a) => (
        <p className="dim" key={a.id}>
          <Link className="link" href={`/adventures/${a.id}`}>Past: {a.title ?? "Adventure"}</Link>{" "}
          ({(a.state as { ending?: string }).ending ?? "ended"})
        </p>
      ))}

      <div className="row">
        <Link className="btn" href="/">Back to the tavern</Link>
        <details>
          <summary className="link">Leave party</summary>
          <form action={leaveParty.bind(null, party.id)}>
            <SubmitButton className="linkbtn" pendingText="...">Yes, leave {party.name}</SubmitButton>
          </form>
        </details>
      </div>
    </Screen>
  );
}

function one<T>(v: T | T[] | null): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Choices, Screen } from "@/components/Screen";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { requireUser } from "@/lib/auth";
import { COMPANIONS, getCompanion, PERSONALITY_TEXT } from "@/engine/companions";
import { addCompanion, chooseCharacter, dismissCompanion, leaveParty } from "../actions";

export const dynamic = "force-dynamic";

export default async function PartyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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
              <button className="linkbtn" type="submit">Dismiss</button>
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
                    <button type="submit">
                      <span>
                        {s.name}, {s.species.name} {s.className}
                        <span className="sub">{c.bio}</span>
                      </span>
                    </button>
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
      <p className="dim">Adventures arrive in the next update. For now, gather your party.</p>

      <div className="row">
        <Link className="btn" href="/">Back to the tavern</Link>
        <details>
          <summary className="link">Leave party</summary>
          <form action={leaveParty.bind(null, party.id)}>
            <button className="linkbtn" type="submit">Yes, leave {party.name}</button>
          </form>
        </details>
      </div>
    </Screen>
  );
}

function one<T>(v: T | T[] | null): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

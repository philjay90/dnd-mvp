import Link from "next/link";
import { Choices, Screen } from "@/components/Screen";
import { Portrait } from "@/components/Portrait";
import { supabaseServer } from "@/lib/supabase/server";
import { signOut } from "./login/actions";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await supabaseServer();
  if (!supabase) {
    return (
      <Screen title="Setup needed" menu={false}>
        <p>The game is deployed but not connected to its database yet.</p>
        <p className="dim">Add the Supabase settings in Vercel, then redeploy.</p>
      </Screen>
    );
  }
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return (
      <Screen title="Dungeon Party" status="v0.1" menu={false}>
        <p>A tavern. Rain on the shutters. Somewhere in the back, a group of friends is plotting something foolish.</p>
        <p className="dim">Up to four players. One move every couple of days. No dungeon master: the game runs itself.</p>
        <Choices>
          <li><Link href="/login">Sign in</Link></li>
          <li><Link href="/login?mode=signup">Create an account</Link></li>
        </Choices>
      </Screen>
    );
  }

  const [{ data: profile }, { data: chars }, { data: parties }] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", data.user.id).single(),
    supabase.from("characters").select("id, name, choices, portrait_url").eq("owner_id", data.user.id).order("created_at"),
    supabase.from("party_members").select("party_id, parties(name)").eq("user_id", data.user.id),
  ]);

  return (
    <Screen title="The Tavern" status={profile?.display_name ?? ""}>
      <p>Welcome back, {profile?.display_name ?? "adventurer"}. What will you do?</p>

      <h2 id="characters">Your characters</h2>
      {chars && chars.length > 0 ? (
        <Choices>
          {chars.map((c) => (
            <li key={c.id}>
              <Link href={`/characters/${c.id}`}>
                <Portrait url={c.portrait_url} name={c.name} classId={(c.choices as { classId: string }).classId} size={36} />
                <span>
                  {c.name}
                  <span className="sub">{describe(c.choices)}</span>
                </span>
              </Link>
            </li>
          ))}
        </Choices>
      ) : (
        <p className="dim">None yet.</p>
      )}

      <h2 id="parties">Your parties</h2>
      {parties && parties.length > 0 ? (
        <Choices>
          {parties.map((p) => (
            <li key={p.party_id}>
              <Link href={`/parties/${p.party_id}`}>{partyName(p.parties)}</Link>
            </li>
          ))}
        </Choices>
      ) : (
        <p className="dim">You are not in a party yet.</p>
      )}

      <h2>Actions</h2>
      <Choices>
        <li><Link href="/characters/new">Create a character</Link></li>
        <li><Link href="/parties/new">Start a new party</Link></li>
        <li><Link href="/join">Join a friend&apos;s party with a code</Link></li>
      </Choices>
      <form action={signOut}>
        <button className="linkbtn" type="submit">Sign out</button>
      </form>
    </Screen>
  );
}

function describe(choices: unknown): string {
  const c = choices as { speciesId?: string; classId?: string };
  const cap = (s?: string) => (s ? s[0].toUpperCase() + s.slice(1) : "");
  return `${cap(c.speciesId)} ${cap(c.classId)}, level 3`;
}

function partyName(p: unknown): string {
  const v = Array.isArray(p) ? p[0] : p;
  return (v as { name?: string } | null)?.name ?? "Party";
}

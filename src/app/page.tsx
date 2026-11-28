import Link from "next/link";
import { Choices, Screen } from "@/components/Screen";
import { Portrait } from "@/components/Portrait";
import { supabaseServer } from "@/lib/supabase/server";
import { signOut } from "./login/actions";
import { SPECIES } from "@/engine/srd/species";
import { CLASSES } from "@/engine/srd/classes";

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
      <Screen title="Groundside" status="v0.1" menu={false}>
        <p>The Low Tide: a floating bar moored a mile out in a warm tropical bay, lanterns on the water, the shore a string of lights on the horizon. Somewhere in the back, a group of friends is plotting something foolish.</p>
        <p className="dim">Up to four players. One move every couple of days. No game master: the game runs itself.</p>
        <Choices>
          <li><Link href="/login">Sign in</Link></li>
          <li><Link href="/login?mode=signup">Create an account</Link></li>
        </Choices>
      </Screen>
    );
  }

  const [{ data: profile }, { data: chars }, { data: partyRows }] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", data.user.id).single(),
    supabase.from("characters").select("id, name, choices, portrait_url, ashore").eq("owner_id", data.user.id).order("created_at"),
    supabase.from("party_members").select("party_id, parties(name, solo)").eq("user_id", data.user.id),
  ]);
  // Hidden one-person parties only hold get-to-shore tutorials.
  const parties = (partyRows ?? []).filter((p) => !(Array.isArray(p.parties) ? p.parties[0] : p.parties as { solo?: boolean } | null)?.solo);

  return (
    <Screen title="The Low Tide" status={profile?.display_name ?? ""}>
      <p>Welcome back, {profile?.display_name ?? "stranger"}. What will you do?</p>

      <h2 id="characters">Your characters</h2>
      {chars && chars.length > 0 ? (
        <Choices>
          {chars.map((c) => (
            <li key={c.id}>
              <Link href={`/characters/${c.id}`}>
                <Portrait url={c.portrait_url} name={c.name} classId={(c.choices as { classId: string }).classId} size={36} />
                <span>
                  {c.name}
                  <span className="sub">{describe(c.choices)}{c.ashore ? "" : " · still at sea"}</span>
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
  const sp = SPECIES.find((x) => x.id === c.speciesId)?.name ?? "";
  const cl = CLASSES.find((x) => x.id === c.classId)?.name ?? "";
  return `${sp} ${cl}, level 3`;
}

function partyName(p: unknown): string {
  const v = Array.isArray(p) ? p[0] : p;
  return (v as { name?: string } | null)?.name ?? "Party";
}

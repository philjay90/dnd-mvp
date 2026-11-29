import Link from "next/link";
import { Choices, Screen } from "@/components/Screen";
import { Portrait } from "@/components/Portrait";
import { HomeScreenHint } from "@/components/HomeScreenHint";
import { supabaseServer } from "@/lib/supabase/server";
import { SPECIES } from "@/engine/srd/species";
import { CLASSES } from "@/engine/srd/classes";
import { whereIs, type Where } from "@/engine/lowtide";

const WHERE_NOTE: Record<Where, string> = { tutorial: " · still at sea", low_tide: " · at the Low Tide", boat: " · on the boats", ashore: "" };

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
        <p>The Low Tide sits a mile out in the bay, far enough that the shore is just a string of lights. The noodles are good, the radio only plays old songs, and somewhere at the back a group of friends is plotting something foolish.</p>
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
    supabase.from("characters").select("id, name, choices, portrait_url, ashore, at_low_tide, boat_eta").eq("owner_id", data.user.id).order("created_at"),
    supabase.from("party_members").select("party_id, parties(name, solo)").eq("user_id", data.user.id),
  ]);
  // Hidden one-person parties only hold get-to-shore tutorials.
  const parties = (partyRows ?? []).filter((p) => !(Array.isArray(p.parties) ? p.parties[0] : p.parties as { solo?: boolean } | null)?.solo);

  return (
    <Screen title="Groundside" art="/art/bay.png" status={profile?.display_name ?? ""}>
      <HomeScreenHint />
      <p>Welcome back, {profile?.display_name ?? "stranger"}. What will you do?</p>

      <h2 id="characters">Your characters</h2>
      <Link className="btn btn-wide" href="/characters/new">+ New character</Link>
      {chars && chars.length > 0 ? (
        <Choices>
          {chars.map((c) => (
            <li key={c.id}>
              <Link href={`/characters/${c.id}`}>
                <Portrait url={c.portrait_url} name={c.name} classId={(c.choices as { classId: string }).classId} size={36} />
                <span>
                  {c.name}
                  <span className="sub">{describe(c.choices)}{WHERE_NOTE[whereIs(c)]}</span>
                </span>
              </Link>
            </li>
          ))}
        </Choices>
      ) : (
        <p className="dim">None yet.</p>
      )}

      <h2 id="parties">Your parties</h2>
      <Link className="btn btn-wide" href="/parties/new">+ New party</Link>
      {parties && parties.length > 0 ? (
        <Choices>
          {parties.map((p) => (
            <li key={p.party_id}>
              <Link href={`/parties/${p.party_id}`}>{partyName(p.parties)}</Link>
            </li>
          ))}
        </Choices>
      ) : (
        <p className="dim">
          Not in a party yet. Start one, or <Link className="link" href="/join">join with a friend&apos;s code</Link>.
        </p>
      )}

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

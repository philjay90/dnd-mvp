import Link from "next/link";
import { notFound } from "next/navigation";
import { Choices, Screen } from "@/components/Screen";
import { requireUser } from "@/lib/auth";
import { humanVoters, maybeResolve, toSeats, type AdventureRow, type TurnLog } from "@/lib/game";
import { checkName, choicesFor, getScene } from "@/engine/adventure";
import { signed } from "@/engine/srd/core";
import { castVote } from "../actions";

export const dynamic = "force-dynamic";

const ENDING_TITLE = { victory: "Victory", defeat: "Defeat", neutral: "The End" } as const;

export default async function AdventurePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();

  // If the deadline passed while nobody was looking, settle the turn now.
  await maybeResolve(id);

  const { data: adv } = await supabase.from("adventures").select("*").eq("id", id).maybeSingle<AdventureRow>();
  if (!adv) notFound();
  const [{ data: lastTurn }, { data: votes }] = await Promise.all([
    supabase.from("adventure_turns").select("log").eq("adventure_id", id).order("turn", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("votes").select("user_id, choice_id, use_override").eq("adventure_id", id).eq("turn", adv.turn),
  ]);

  const seats = toSeats(adv.seats);
  const mySeat = seats.find((s) => s.id === `u:${user.id}`);
  const scene = getScene(adv.module, adv.state.sceneId);
  const log = lastTurn?.log as TurnLog | undefined;
  const myVote = votes?.find((v) => v.user_id === user.id);
  const waiting = humanVoters(adv).filter((s) => !votes?.some((v) => `u:${v.user_id}` === s.id));
  const finished = adv.status === "finished";
  const ending = adv.state.ending;
  const status = finished ? ENDING_TITLE[ending ?? "neutral"] : `Turn ${adv.turn}/${adv.module.maxTurns}`;

  return (
    <Screen art={scene.art} title={finished && !scene.ending ? "The End" : scene.title} status={status}>
      {log && <LastTurn log={log} module={adv.module} />}

      {(!finished || scene.ending) && <p>{scene.text}</p>}
      {finished && !scene.ending && (
        <p>{ending === "defeat" ? "The whole party lies knocked out. Villagers drag you to safety, but the mission has failed." : "Time has run out. The adventure ends here, unfinished."}</p>
      )}

      <h2>The party</h2>
      <div className="kv">
        {seats.flatMap((s) => {
          const hp = adv.state.hp[s.id] ?? 0;
          return [
            <span key={s.id}>{s.sheet.name}{s.id.startsWith("c:") ? " (AI)" : ""}</span>,
            <span key={s.id + "hp"} className={hp === 0 ? "error" : undefined}>
              {hp === 0 ? "KNOCKED OUT" : `${hp}/${s.sheet.maxHp} HP`}
            </span>,
          ];
        })}
      </div>
      {adv.state.gold > 0 && <p className="dim">Party gold: {adv.state.gold}</p>}

      {finished ? (
        <p><Link className="btn" href={`/parties/${adv.party_id}`}>Back to the party</Link></p>
      ) : (
        <>
          <h2>What do you do?</h2>
          {mySeat && (adv.state.hp[mySeat.id] ?? 0) > 0 ? (
            <VoteForm
              adventureId={adv.id}
              choices={choicesFor(scene, adv.state, mySeat).map((c) => ({
                id: c.id,
                label: c.label,
                classOnly: !!c.classOnly,
                check: c.check ? `${checkName(c.check.kind)}, DC ${c.check.dc}` : undefined,
              }))}
              myChoice={myVote?.choice_id}
              canOverride={!adv.state.overridesUsed.includes(mySeat.id)}
              overriding={!!myVote?.use_override}
            />
          ) : (
            <p className="dim">{mySeat ? "You're knocked out. Your friends decide for now." : "You're watching this adventure."}</p>
          )}
          <p className="dim">
            {waiting.length ? `Waiting on: ${waiting.map((s) => s.playerName).join(", ")}. ` : ""}
            The turn resolves when everyone has chosen, or {timeLeft(adv.deadline)}. AI companions choose when the turn resolves.
          </p>
          <p><Link className="link" href={`/parties/${adv.party_id}`}>&lt; Party</Link></p>
        </>
      )}
    </Screen>
  );
}

function VoteForm({
  adventureId,
  choices,
  myChoice,
  canOverride,
  overriding,
}: {
  adventureId: string;
  choices: { id: string; label: string; classOnly: boolean; check?: string }[];
  myChoice?: string;
  canOverride: boolean;
  overriding: boolean;
}) {
  return (
    <form action={castVote.bind(null, adventureId)}>
      {myChoice && <p className="ok">Your choice is in. You can change it until the turn resolves.</p>}
      <Choices>
        {choices.map((c) => (
          <li key={c.id}>
            <button type="submit" name="choice" value={c.id} aria-pressed={myChoice === c.id}>
              <span>
                {c.label}
                {(c.check || c.classOnly) && (
                  <span className="sub">
                    {c.classOnly ? "Only you can see this. " : ""}
                    {c.check ? `Roll: ${c.check}` : ""}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </Choices>
      {canOverride && (
        <label className="check">
          <input type="checkbox" name="override" defaultChecked={overriding} /> Use my one override this adventure: my choice
          wins no matter how the others vote.
        </label>
      )}
    </form>
  );
}

function LastTurn({ log, module }: { log: TurnLog; module: AdventureRow["module"] }) {
  const sceneTitle = module.scenes.find((s) => s.id === log.sceneId)?.title ?? "";
  const how = { majority: "by vote", "tie-break": "on a coin toss after a tied vote", override: "by override" }[log.decidedBy];
  return (
    <div className="feature">
      <p className="dim">
        Turn {log.turn}, {sceneTitle}: the party chose &quot;{log.choiceLabel}&quot; {how}.
      </p>
      {log.check && (
        <p className="dim">
          {checkName(log.check.kind)} (DC {log.check.dc}):{" "}
          {log.check.rolls.map((r) => `${r.name} ${r.roll}${signed(r.bonus)}=${r.total}`).join(", ")}.{" "}
          <span className={log.check.success ? "ok" : "error"}>{log.check.success ? "Success!" : "Failure."}</span>
        </p>
      )}
      <p>{log.text}</p>
      {log.hpChanges.length > 0 && (
        <p className="dim">
          {log.hpChanges
            .map((h) => `${h.name} ${h.delta > 0 ? "+" : ""}${h.delta} HP${h.knockedOut ? " (knocked out!)" : ""}`)
            .join(", ")}
        </p>
      )}
    </div>
  );
}

function timeLeft(deadline: string): string {
  const ms = new Date(deadline).getTime() - Date.now();
  if (ms <= 0) return "any moment now";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h >= 1 ? `in ${h}h ${m}m at the latest` : `in ${m}m at the latest`;
}

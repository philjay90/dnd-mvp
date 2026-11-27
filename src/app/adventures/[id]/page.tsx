import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Screen } from "@/components/Screen";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/auth";
import { humanVoters, maybeResolve, toSeats, type AdventureRow, type TurnLog } from "@/lib/game";
import { checkName, choicesFor, getScene, type Choice, type Seat } from "@/engine/adventure";
import { BACKGROUNDS } from "@/engine/srd/backgrounds";
import { signed, type Ability, type SkillId } from "@/engine/srd/core";
import { castVote, markSeen } from "../actions";
import { VoteForm, type ChoiceView } from "./VoteForm";

export const dynamic = "force-dynamic";

const ENDING_TITLE = { victory: "Victory", defeat: "Defeat", neutral: "The End" } as const;

export default async function AdventurePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ change?: string }>;
}) {
  const { id } = await params;
  const { change } = await searchParams;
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
  const seatById = new Map(seats.map((s) => [s.id, s]));
  const mySeat = seats.find((s) => s.id === `u:${user.id}`);
  const scene = getScene(adv.module, adv.state.sceneId);
  const log = lastTurn?.log as TurnLog | undefined;
  const finished = adv.status === "finished";
  const status = finished ? ENDING_TITLE[adv.state.ending ?? "neutral"] : `Turn ${adv.turn}/${adv.module.maxTurns}`;

  // 1. A turn resolved since this player last looked: show what happened first.
  const seen = Number((await cookies()).get(`seen-${id}`)?.value ?? 0);
  if (log && log.turn > seen) {
    const prevScene = adv.module.scenes.find((s) => s.id === log.sceneId) ?? scene;
    return (
      <Screen banner="full" art={prevScene.art} title={prevScene.title} status={`Turn ${log.turn} result`}>
        <TurnResult log={log} seatById={seatById} module={adv.module} />
        <form action={markSeen.bind(null, id, log.turn)}>
          <SubmitButton className="btn" pendingText="...">{finished ? "See how it ends" : "Continue"}</SubmitButton>
        </form>
      </Screen>
    );
  }

  const myVote = votes?.find((v) => v.user_id === user.id);
  const waiting = humanVoters(adv).filter((s) => !votes?.some((v) => `u:${v.user_id}` === s.id));
  const awake = seats.filter((s) => (adv.state.hp[s.id] ?? 0) > 0);
  const canVote = !!mySeat && (adv.state.hp[mySeat.id] ?? 0) > 0;

  const view = (c: Choice): ChoiceView => ({
    id: c.id,
    label: c.label,
    classOnly: c.classOnly,
    check: c.check ? `${checkName(c.check.kind)}, DC ${c.check.dc}${c.check.who === "all" ? ", everyone rolls" : ""}` : undefined,
    hint: c.check ? checkHint(c.check.kind, c.check.who, awake, mySeat) : undefined,
    voters: (votes ?? [])
      .filter((v) => v.choice_id === c.id)
      .map((v) => seatById.get(`u:${v.user_id}`))
      .filter((s): s is Seat => !!s)
      .map((s) => ({ name: s.sheet.name, cls: s.sheet.classId })),
  });

  return (
    <Screen banner="full" art={scene.art} title={finished && !scene.ending ? "The End" : scene.title} status={status}>
      {(!finished || scene.ending) && <p>{scene.text}</p>}
      {finished && !scene.ending && (
        <p>
          {adv.state.ending === "defeat"
            ? "The whole party lies knocked out. Villagers drag you to safety, but the mission has failed."
            : "Time has run out. The adventure ends here, unfinished."}
        </p>
      )}

      <PartyStatus seats={seats} hp={adv.state.hp} gold={adv.state.gold} />

      {finished ? (
        <p>
          <Link className="btn" href={`/parties/${adv.party_id}`}>Back to the party</Link>
        </p>
      ) : (
        <>
          {!canVote ? (
            <p className="dim">{mySeat ? "You're knocked out. Your friends decide for now." : "You're watching this adventure."}</p>
          ) : myVote && change !== "1" ? (
            <div className="panel-box">
              <p className="ok">
                You chose: {scene.choices.find((c) => c.id === myVote.choice_id)?.label ?? myVote.choice_id}
                {myVote.use_override ? " (override!)" : ""}
              </p>
              <p className="dim">
                {waiting.length
                  ? `Waiting for ${waiting.map((s) => s.playerName).join(", ")} to choose.`
                  : "Everyone has chosen."}{" "}
                Your choice is saved, so you can close the game and come back.
              </p>
              <p><Link className="link" href="?change=1">Change my choice</Link></p>
            </div>
          ) : (
            <VoteForm
              action={castVote.bind(null, adv.id)}
              choices={choicesFor(scene, adv.state, mySeat!).map(view)}
              myChoice={myVote?.choice_id}
              canOverride={!adv.state.overridesUsed.includes(mySeat!.id)}
              overriding={!!myVote?.use_override}
            />
          )}
          <p className="dim line">
            Turn ends when everyone has chosen, or {timeLeft(adv.deadline)}.{" "}
            <Link className="link" href={`/parties/${adv.party_id}`}>Party</Link>
          </p>
        </>
      )}
    </Screen>
  );
}

/** "Best: Wren +7 (Criminal past). You: +5" */
function checkHint(kind: string, who: "best" | "all", awake: Seat[], me?: Seat): string {
  const bonus = (s: Seat) =>
    kind.startsWith("save:") ? s.sheet.saves[kind.slice(5) as Ability].bonus : s.sheet.skills.find((k) => k.id === kind)!.bonus;
  if (!awake.length) return "";
  const best = awake.reduce((a, b) => (bonus(b) > bonus(a) ? b : a));
  const bg = BACKGROUNDS.find((b) => b.name === best.sheet.background);
  const why = bg?.skills.includes(kind as SkillId)
    ? ` (${bg.name} past)`
    : best.sheet.skills.find((k) => k.id === kind)?.expertise
      ? " (expert)"
      : "";
  const parts = [who === "best" ? `${best.sheet.name} rolls: ${signed(bonus(best))}${why}` : `Best: ${best.sheet.name} ${signed(bonus(best))}${why}`];
  if (me && me.id !== best.id) parts.push(`You: ${signed(bonus(me))}`);
  return parts.join(". ");
}

/** A compact 2-column strip: name, HP bar and HP for each seat. */
function PartyStatus({ seats, hp, gold }: { seats: Seat[]; hp: Record<string, number>; gold: number }) {
  return (
    <div className="pstatus">
      {seats.map((s) => {
        const h = hp[s.id] ?? 0;
        const pct = Math.round((100 * h) / s.sheet.maxHp);
        return (
          <div key={s.id} className="pcell">
            <span className={`cls-${s.sheet.classId}`}>
              {s.sheet.name}
              {s.id.startsWith("c:") ? <span className="dim"> (AI)</span> : null}
            </span>
            <span className="hpbar" aria-hidden="true">
              <span style={{ width: `${pct}%` }} className={pct <= 25 ? "low" : pct <= 50 ? "mid" : undefined} />
            </span>
            <span className={h === 0 ? "error" : "dim"}>{h === 0 ? "KNOCKED OUT" : `HP ${h}/${s.sheet.maxHp}`}</span>
          </div>
        );
      })}
      {gold > 0 && <div className="pcell dim">Gold: {gold}</div>}
    </div>
  );
}

function TurnResult({ log, seatById, module }: { log: TurnLog; seatById: Map<string, Seat>; module: AdventureRow["module"] }) {
  const how = { majority: "by majority vote", "tie-break": "on a coin toss after a tie", override: "by override" }[log.decidedBy];
  const label = (choiceId: string) =>
    module.scenes.find((s) => s.id === log.sceneId)?.choices.find((c) => c.id === choiceId)?.label ?? choiceId;
  return (
    <>
      <h2>The votes</h2>
      {log.votes.map((v) => {
        const s = seatById.get(v.seatId);
        return (
          <p className="feature" key={v.seatId}>
            <span className={s ? `cls-${s.sheet.classId}` : undefined}>{v.name}</span>
            {v.auto ? <span className="dim"> (AI)</span> : ""}: {label(v.choiceId)}
          </p>
        );
      })}
      <p>
        The party goes with <b className="ok">&quot;{log.choiceLabel}&quot;</b> {how}.
      </p>
      {log.check && (
        <>
          <h2>The roll</h2>
          <p>
            {checkName(log.check.kind)}, needs {log.check.dc}:{" "}
            {log.check.rolls.map((r) => `${r.name} rolled ${r.roll}${signed(r.bonus)} = ${r.total}`).join("; ")}.
          </p>
          <p className={log.check.success ? "result-ok" : "result-bad"}>{log.check.success ? "SUCCESS!" : "FAILURE!"}</p>
        </>
      )}
      <h2>What happens</h2>
      <p>{log.text}</p>
      {log.hpChanges.length > 0 && (
        <p className="dim">
          {log.hpChanges
            .map((h) => `${h.name} ${h.delta > 0 ? "+" : ""}${h.delta} HP${h.knockedOut ? " (knocked out!)" : ""}`)
            .join(", ")}
        </p>
      )}
    </>
  );
}

function timeLeft(deadline: string): string {
  const ms = new Date(deadline).getTime() - Date.now();
  if (ms <= 0) return "any moment now";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h >= 1 ? `in ${h}h ${m}m at the latest` : `in ${m}m at the latest`;
}

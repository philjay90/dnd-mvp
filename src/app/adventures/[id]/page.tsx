import Link from "next/link";
import { BottomBar } from "@/components/BottomBar";
import { KeepAwake } from "@/components/KeepAwake";
import { FightLog } from "@/components/FightLog";
import { EnemyStatus } from "@/components/Foes";
import { TUTORIAL_ID } from "@/engine/modules/tutorial";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Screen } from "@/components/Screen";
import { ArtModal, ResultSequence, type ResultStep } from "@/components/Overlay";
import { requireUser } from "@/lib/auth";
import { humanVoters, maybeResolve, toSeats, type AdventureRow, type TurnLog } from "@/lib/game";
import { checkName, getScene, sceneArt, optionsFor, type AdventureState, type Check, type Seat } from "@/engine/adventure";
import { PLANS } from "@/engine/combat";
import { companionPortrait } from "@/engine/companions";
import { Portrait } from "@/components/Portrait";
import { BACKGROUNDS } from "@/engine/srd/backgrounds";
import { signed, type Ability, type SkillId } from "@/engine/srd/core";
import { act, castVote, closeAct, markSeen } from "../actions";
import type { ActionLog } from "@/engine/explore";
import { JournalBody, KitPanel, ProbePanel, tabsFor, type Tab } from "./Explore";
import { Tabs } from "./Tabs";
import { sceneMusic } from "@/engine/music";
import { VoteForm, type ChoiceView } from "./VoteForm";

export const dynamic = "force-dynamic";

const ENDING_TITLE = { victory: "Victory", defeat: "Defeat", neutral: "The End" } as const;

export default async function AdventurePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ change?: string; panel?: string; tab?: string; act?: string; e?: string }>;
}) {
  const { id } = await params;
  const { change, panel, tab: tabParam, act: actParam, e: errorMsg } = await searchParams;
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
  // Portraits: players' saved characters, and the companions' built-in ones.
  const charIds = adv.seats.map((s) => s.characterId).filter((x): x is string => !!x);
  const { data: portraitRows } = charIds.length
    ? await supabase.from("characters").select("id, portrait_url").in("id", charIds)
    : { data: [] as { id: string; portrait_url: string | null }[] };
  const portraits: Record<string, string | null> = Object.fromEntries(
    adv.seats.map((s) => [
      s.id,
      s.id.startsWith("c:") ? companionPortrait(s.id.slice(2)) : (portraitRows?.find((r) => r.id === s.characterId)?.portrait_url ?? null),
    ]),
  );
  const seatById = new Map(seats.map((s) => [s.id, s]));
  const mySeat = seats.find((s) => s.id === `u:${user.id}`);
  const scene = getScene(adv.module, adv.state.sceneId);
  const log = lastTurn?.log as TurnLog | undefined;
  const finished = adv.status === "finished";
  const tutorial = adv.module_id === TUTORIAL_ID;
  const status = finished ? ENDING_TITLE[adv.state.ending ?? "neutral"] : `Turn ${adv.turn}/${adv.module.maxTurns}`;

  // 1. A turn resolved since this player last looked: show what happened first.
  const seen = Number((await cookies()).get(`seen-${id}`)?.value ?? 0);
  if (log && log.turn > seen) {
    const prevScene = adv.module.scenes.find((s) => s.id === log.sceneId) ?? scene;
    // What people found with Look and Talk while waiting for this turn.
    const { data: actionRows } = await supabase.from("adventure_actions").select("log").eq("adventure_id", id).eq("turn", log.turn).order("id");
    const recap = (actionRows ?? []).map((r) => r.log as ActionLog);
    return (
      <Screen
        art={sceneArt(prevScene, adv.state)}
        // The turn that runs into a fight already plays the fight theme.
        music={!finished && scene.fight ? "fight" : sceneMusic(prevScene)}
        title={prevScene.title}
        status={`Turn ${log.turn} result`}
        overlay={
          <ResultSequence
            steps={resultSteps(log, seatById, adv.module, adv.seats.filter((x) => x.id.startsWith("u:")).length > 1 ? recap : [])}
            action={markSeen.bind(null, id, log.turn)}
            finalLabel={finished ? "See how it ends" : "Continue"}
          />
        }
      >
        <p className="dim">{prevScene.text}</p>
      </Screen>
    );
  }

  const myVote = votes?.find((v) => v.user_id === user.id);
  const waiting = humanVoters(adv).filter((s) => !votes?.some((v) => `u:${v.user_id}` === s.id));
  const awake = seats.filter((s) => (adv.state.hp[s.id] ?? 0) > 0);
  const canVote = !!mySeat && (adv.state.hp[mySeat.id] ?? 0) > 0;
  const fighting = !!scene.fight && !finished;
  const myPick = myVote
    ? (fighting ? PLANS.find((p) => p.id === myVote.choice_id)?.label : scene.choices.find((c) => c.id === myVote.choice_id)?.label) ??
      myVote.choice_id
    : undefined;

  const view = (c: { id: string; label: string; sub?: string; classOnly?: string; check?: Check; requiresFlag?: string }): ChoiceView => ({
    id: c.id,
    label: c.label,
    classOnly: c.classOnly,
    unlocked: !!c.requiresFlag,
    sub: c.sub,
    check: c.check
      ? `${checkName(c.check.kind)}, DC ${c.check.dc}${c.check.who === "all" ? ", everyone rolls" : ""}${adv.state.edges?.includes(c.check.kind) ? ", with advantage" : ""}`
      : undefined,
    hint: c.check ? checkHint(c.check.kind, c.check.who, awake, mySeat) : undefined,
    voters: (votes ?? [])
      .filter((v) => v.choice_id === c.id)
      .map((v) => seatById.get(`u:${v.user_id}`))
      .filter((s): s is Seat => !!s)
      .map((s) => ({ name: s.sheet.name, cls: s.sheet.classId })),
  });

  const tabs = finished ? [] : tabsFor(scene, adv.module, adv.state);
  const tab: Tab = tabs.some((t) => t.id === tabParam) ? (tabParam as Tab) : "decide";
  const actIn = (t: Tab) => act.bind(null, adv.id, t);
  // The result of a Look/Talk/Kit action this player just took.
  const { data: actRow } = actParam
    ? await supabase.from("adventure_actions").select("log, seat_id").eq("id", Number(actParam)).eq("adventure_id", id).maybeSingle()
    : { data: null };
  const actLog = actRow && actRow.seat_id === mySeat?.id ? (actRow.log as ActionLog) : undefined;

  return (
    <Screen
      art={sceneArt(scene, adv.state)}
      music={finished ? "public" : sceneMusic(scene)}
      title={finished && !scene.ending ? "The End" : scene.title}
      status={status}
      menuItems={[
        { href: `/adventures/${id}?panel=party`, label: "Party status" },
        { href: `/adventures/${id}?panel=journal`, label: `Journal${adv.state.journal?.length ? ` (${adv.state.journal.length})` : ""}` },
      ]}
      overlay={
        actLog ? (
          <ResultSequence steps={actionSteps(actLog)} action={closeAct.bind(null, id, tab)} finalLabel="Continue" />
        ) : panel === "journal" ? (
          <ArtModal
            title="Journal"
            foot={
              <>
                <span />
                <Link className="btnlike" href={`/adventures/${id}`}>Close</Link>
              </>
            }
          >
            <div className="art-modal-body">
              <JournalBody journal={adv.state.journal ?? []} />
            </div>
          </ArtModal>
        ) : panel === "party" ? (
          <ArtModal
            title="Party status"
            foot={
              <>
                <span />
                <Link className="btnlike" href={`/adventures/${id}`}>Close</Link>
              </>
            }
          >
            <div className="art-modal-body">
              <PartyStatus seats={seats} state={adv.state} portraits={portraits} />
            </div>
          </ArtModal>
        ) : undefined
      }
    >
      {!finished && <KeepAwake />}
      {(!finished || scene.ending) &&
        scene.text.split("\n\n").map((para, k) =>
          para.startsWith("TIP: ") ? (
            <p key={k} className="tip">
              <span className="tip-label">TIP</span> {para.slice(5)}
            </p>
          ) : (
            <p key={k}>{para}</p>
          ),
        )}
      {finished && !scene.ending && (
        <p>
          {adv.state.ending === "defeat"
            ? "The whole party lies knocked out. Villagers drag you to safety, but the mission has failed."
            : "Time has run out. The adventure ends here, unfinished."}
        </p>
      )}

      {finished ? (
        <BottomBar>
          {tutorial ? (
            <Link className="btn" href="/">Find your friends</Link>
          ) : (
            <Link className="btn" href={`/parties/${adv.party_id}`}>Back to the party</Link>
          )}
        </BottomBar>
      ) : (
        <>
          {errorMsg && <p className="error">{errorMsg}</p>}
          <Tabs
            tabs={tabs}
            initial={tab}
            panels={{
              look: <ProbePanel kind="look" module={adv.module} scene={scene} state={adv.state} seats={seats} me={mySeat} action={actIn("look")} />,
              talk: <ProbePanel kind="talk" module={adv.module} scene={scene} state={adv.state} seats={seats} me={mySeat} action={actIn("talk")} />,
              kit: <KitPanel module={adv.module} state={adv.state} me={mySeat} action={actIn("kit")} />,
              decide: !canVote ? (
            <p className="dim">{mySeat ? "You're knocked out. Your friends decide for now." : "You're watching this adventure."}</p>
          ) : myVote && change !== "1" ? (
            <div className="panel-box">
              <p className="ok">
                {fighting ? "Your plan" : "You chose"}: {myPick}
                {myVote.use_override && !fighting ? " (override!)" : ""}
              </p>
              <p className="dim">
                {waiting.length
                  ? `Waiting for ${waiting.map((s) => s.playerName).join(", ")} to choose.`
                  : "Everyone has chosen."}{" "}
                Your choice is saved, so you can close the game and come back.
              </p>
              <p className="row">
                <Link className="link" href="?change=1">{fighting ? "Change my plan" : "Change my choice"}</Link>
                <Link className="link" href={`/adventures/${id}`}>Check again</Link>
              </p>
            </div>
          ) : (
            <>
            {fighting && adv.state.fight && <EnemyStatus enemies={adv.state.fight.enemies} target={adv.state.fight.target} />}
            <VoteForm
              action={castVote.bind(null, adv.id)}
              choices={optionsFor(scene, adv.state, mySeat!).map(view)}
              fight={fighting}
              solo={adv.seats.filter((x) => x.id.startsWith("u:")).length === 1}
              myChoice={myVote?.choice_id}
              canOverride={!adv.state.overridesUsed.includes(mySeat!.id)}
              overriding={!!myVote?.use_override}
            />
            </>
          ),
            }}
          />
          {!tutorial && (
            <p className="dim line">
              {fighting ? "The fight plays out" : "Turn ends"} when everyone has chosen, or {timeLeft(adv.deadline)}.{" "}
              <Link className="link" href={`/parties/${adv.party_id}`}>Party</Link>
            </p>
          )}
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

/** Everyone's HP (and charge cells), for the menu's Party status pop-up. */
function PartyStatus({ seats, state, portraits }: { seats: Seat[]; state: AdventureState; portraits: Record<string, string | null> }) {
  return (
    <>
      <div className="pstatus">
        {seats.map((s) => {
          const h = state.hp[s.id] ?? 0;
          const pct = Math.round((100 * h) / s.sheet.maxHp);
          const res = state.res?.[s.id];
          const slots = s.sheet.spellcasting?.slots.map((sl) => `${res?.slots[String(sl.level)] ?? sl.count}/${sl.count}`);
          return (
            <div key={s.id} className="pcell">
              <Portrait url={portraits[s.id]} name={s.sheet.name} classId={s.sheet.classId} size={44} />
              <span className={`cls-${s.sheet.classId}`}>
                {s.sheet.name}
                {s.id.startsWith("c:") ? <span className="dim"> (AI)</span> : null}
              </span>
              <span className="hpbar" aria-hidden="true">
                <span style={{ width: `${pct}%` }} className={pct <= 25 ? "low" : pct <= 50 ? "mid" : undefined} />
              </span>
              <span className={h === 0 ? "error" : "dim"}>{h === 0 ? "KNOCKED OUT" : `HP ${h}/${s.sheet.maxHp}`}</span>
              {slots && <span className="slots">Charge cells {slots.join(" · ")}</span>}
            </div>
          );
        })}
      </div>
      <p className="dim">Scrip: {state.gold}</p>
      {(state.knockouts?.length ?? 0) > 0 && (
        <p className="dim">
          Knocked out this adventure (a scar each at the end):{" "}
          {state.knockouts!.map((k) => seats.find((s) => s.id === k)?.sheet.name).join(", ")}
        </p>
      )}
    </>
  );
}

/** The pop-ups after a Look, Talk or Kit action: the dice, then what you found. */
function actionSteps(a: ActionLog): ResultStep[] {
  const steps: ResultStep[] = [];
  if (a.check) {
    steps.push({
      kind: "dice",
      title: `${checkName(a.check.kind)} check${a.check.advantage ? " (advantage)" : ""}`,
      dc: a.check.dc,
      rolls: [{ name: a.name, roll: a.check.roll, bonus: a.check.bonus, total: a.check.total }],
      success: a.check.success,
    });
  }
  steps.push({
    kind: "text",
    title: a.label,
    body: (
      <>
        <p>{a.text}</p>
        {a.journal && (
          <p className="ok">
            {a.journal.kind === "item" ? "Added to the Kit" : "Added to the Journal"}: {a.journal.text}
          </p>
        )}
        {a.hpChanges.length > 0 && (
          <p className="dim">{a.hpChanges.map((h) => `${h.name} ${h.delta > 0 ? "+" : ""}${h.delta} HP${h.knockedOut ? " (knocked out!)" : ""}`).join(", ")}</p>
        )}
      </>
    ),
  });
  return steps;
}

/** The pop-ups shown after a turn: what people found while waiting, the dice, then what happened. */
function resultSteps(log: TurnLog, seatById: Map<string, Seat>, module: AdventureRow["module"], recap: ActionLog[] = []): ResultStep[] {
  const steps: ResultStep[] = [];
  if (recap.length) {
    steps.push({
      kind: "text",
      title: "While you waited",
      body: (
        <>
          {recap.map((a, k) => {
            const s = seatById.get(a.seatId);
            return (
              <p key={k} className="line">
                <span className={s ? `cls-${s.sheet.classId}` : undefined}>{a.name}</span>: {a.label}.{" "}
                {a.journal ? <span className="ok">{a.journal.text}</span> : <span className="dim">{a.success ? "Done." : "No luck."}</span>}
              </p>
            );
          })}
        </>
      ),
    });
  }
  const name = (seatId: string, fallback: string) => {
    const s = seatById.get(seatId);
    return <span className={s ? `cls-${s.sheet.classId}` : undefined}>{fallback}</span>;
  };
  const hp =
    log.hpChanges.length > 0 ? (
      <p className="dim">
        {log.hpChanges.map((h) => `${h.name} ${h.delta > 0 ? "+" : ""}${h.delta} HP${h.knockedOut ? " (knocked out!)" : ""}`).join(", ")}
      </p>
    ) : null;

  if (log.fight) {
    const planLabel = (id: string) => PLANS.find((p) => p.id === id)?.label ?? id;
    steps.push({
      kind: "text",
      title: log.fight.result === "ongoing" ? "The fight" : log.fight.result === "won" ? "Victory!" : log.fight.result === "fled" ? "Retreat!" : "Defeat",
      body: (
        <>
          <p className="line dim">
            Plans:{" "}
            {log.votes.map((v, k) => (
              <span key={v.seatId}>
                {k ? " · " : ""}
                {name(v.seatId, v.name)}: {planLabel(v.choiceId)}
                {v.auto ? " (auto)" : ""}
              </span>
            ))}
          </p>
          <FightLog
            lines={log.fight.lines}
            rolls={log.fight.rolls}
            after={
              <>
                <EnemyStatus enemies={log.fight.enemies} target={log.fight.target} />
                {log.fight.result !== "ongoing" && <p>{log.text}</p>}
                {hp}
              </>
            }
          />
        </>
      ),
    });
    return steps;
  }

  const how = { majority: "by majority vote", "tie-break": "on a coin toss after a tie", override: "by override", plans: "" }[log.decidedBy];
  const label = (choiceId: string) =>
    module.scenes.find((s) => s.id === log.sceneId)?.choices.find((c) => c.id === choiceId)?.label ?? choiceId;
  if (log.check) {
    steps.push({ kind: "dice", title: `${checkName(log.check.kind)} check${log.check.advantage ? " (advantage)" : ""}`, dc: log.check.dc, rolls: log.check.rolls, success: log.check.success });
  }
  steps.push({
    kind: "text",
    title: "What happens",
    body: (
      <>
        <p>
          The party goes with <b className="ok">&quot;{log.choiceLabel}&quot;</b> {how}.
        </p>
        <p>{log.text}</p>
        {hp}
        <p className="dim line">Votes:</p>
        {log.votes.map((v) => (
          <p className="line dim" key={v.seatId}>
            {name(v.seatId, v.name)}
            {v.auto ? " (AI)" : ""}: {label(v.choiceId)}
          </p>
        ))}
      </>
    ),
  });
  return steps;
}

function timeLeft(deadline: string): string {
  const ms = new Date(deadline).getTime() - Date.now();
  if (ms <= 0) return "any moment now";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h >= 1 ? `in ${h}h ${m}m at the latest` : `in ${m}m at the latest`;
}

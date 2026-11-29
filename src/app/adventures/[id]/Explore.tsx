import type { ReactNode } from "react";
import { Pick } from "@/components/Pick";
import { checkName, type AdventureModule, type AdventureState, type JournalEntry, type Scene, type Seat } from "@/engine/adventure";
import { actionsLeft, difficulty, kitItems, probesFor, type ActionLog, type ProbeView } from "@/engine/explore";
import type { ResultStep } from "@/components/Overlay";
import { signed, type Ability, type SkillId } from "@/engine/srd/core";

export type Tab = "decide" | "look" | "talk" | "kit" | "stash" | "notes";

/** Which tabs a scene has. Decide is always there; the others only when they have something in them. */
export function tabsFor(scene: Scene, module: AdventureModule, state: AdventureState): { id: Tab; label: string }[] {
  const tabs: { id: Tab; label: string }[] = [{ id: "decide", label: scene.fight ? "Plan" : "Decide" }];
  if (!scene.fight && scene.look?.length) tabs.push({ id: "look", label: "Look" });
  if (!scene.fight && scene.talk) tabs.push({ id: "talk", label: "Talk" });
  if (kitItems(module, state).length) tabs.push({ id: "kit", label: "Kit" });
  return tabs;
}

function bonus(seat: Seat, kind: string): number {
  if (kind.startsWith("save:")) return seat.sheet.saves[kind.slice(5) as Ability].bonus;
  return seat.sheet.skills.find((s) => s.id === (kind as SkillId))?.bonus ?? 0;
}

/** The Look or Talk tab. */
export function ProbePanel({
  kind,
  module,
  scene,
  state,
  seats,
  me,
  action,
  aboard = false,
}: {
  kind: "look" | "talk";
  module: AdventureModule;
  scene: Scene;
  state: AdventureState;
  seats: Seat[];
  me?: Seat;
  action: (form: FormData) => Promise<void>;
  /** At the Low Tide between adventures: no action limit, and no party. */
  aboard?: boolean;
}) {
  if (!me) return <p className="dim">You're watching this adventure.</p>;
  const all = probesFor(scene, state, seats, me).filter((p) => p.kind === kind);
  const open = all.filter((p) => p.status === "open");
  const closed = all.filter((p) => p.status !== "open");
  const left = actionsLeft(state, me.id, module);
  const awake = (state.hp[me.id] ?? 0) > 0;
  const intro =
    kind === "talk" ? (
      <p className="line">
        Talking to <b>{scene.talk?.npc}</b>.
      </p>
    ) : (
      <p className="line">Have a closer look around.</p>
    );
  const note = aboard ? (
    <p className="dim line">Take your time. Anything that doesn&apos;t work out, you can try again next time you&apos;re back.</p>
  ) : (
    <p className="dim line">
      {left > 0 ? `You have ${left} action${left === 1 ? "" : "s"} left in this scene.` : "You've used your actions for this scene."} These don't use up a turn, and
      everyone sees what you find in the Journal.
    </p>
  );
  return (
    <>
      {intro}
      {note}
      {closed.length > 0 && <Done items={closed} />}
      {!awake ? (
        <p className="dim">You're knocked out.</p>
      ) : left === 0 || open.length === 0 ? (
        open.length === 0 && <p className="dim">Nothing more to {kind === "talk" ? "ask" : "find"} here for you.</p>
      ) : (
        <Pick
          action={action}
          name="action"
          confirm={kind === "talk" ? "Ask" : "Try it"}
          empty={kind === "talk" ? "Tick something to ask" : "Tick a spot first"}
          pendingText="Rolling..."
          options={open.map((p) => probeOption(p, me))}
        />
      )}
    </>
  );
}

function probeOption(p: ProbeView, me: Seat) {
  const c = p.probe.check;
  const sub = c ? `${checkName(c.kind)}, ${difficulty(c.dc)}. You: ${signed(bonus(me, c.kind))}` : "No roll needed";
  const extra: ReactNode[] = [];
  if (p.noticedBy) extra.push(`${p.noticedBy} noticed this.`);
  if (p.help) extra.push(`You'd roll with advantage: ${p.failedBy.join(", ")} tried first.`);
  return {
    id: `${p.kind}:${p.probe.id}`,
    title: (
      <>
        {p.probe.risky && <span className="badge risky">RISKY</span>}
        {p.probe.label}
      </>
    ),
    sub,
    extra: extra.length ? <span className="meta dim">{extra.join(" ")}</span> : undefined,
  };
}

function Done({ items }: { items: ProbeView[] }) {
  return (
    <ul className="done-list">
      {items.map((p) => (
        <li key={p.key} className="dim">
          {p.status === "done" ? "✓" : "✗"} {p.probe.label}
          {p.status === "tried" ? " (you tried)" : ""}
        </li>
      ))}
    </ul>
  );
}

/** The Kit tab: what the party carries, and using it. */
export function KitPanel({
  module,
  state,
  me,
  seats = [],
  action,
}: {
  module: AdventureModule;
  state: AdventureState;
  me?: Seat;
  seats?: Seat[];
  action: (form: FormData) => Promise<void>;
}) {
  const items = kitItems(module, state);
  const names = new Map(seats.map((s) => [s.id, s.sheet.name]));
  // Each carried thing and whose pack it goes home in.
  const owners = (state.kit ?? []).flatMap((id, n) => (module.items?.some((i) => i.id === id) ? [state.kitOwners?.[n]] : []));
  const ownerOf = (k: number) => {
    const id = owners[k];
    return id ? (id === me?.id ? "yours" : names.get(id)) : undefined;
  };
  const usable = items.filter((i) => i.use);
  const left = me ? actionsLeft(state, me.id, module) : 0;
  const awake = !!me && (state.hp[me.id] ?? 0) > 0;
  return (
    <>
      <p className="line">The party is carrying:</p>
      <ul className="done-list">
        {items.map((i, k) => (
          <li key={k}>
            <b>{i.name}</b>{ownerOf(k) ? <span className="dim"> ({ownerOf(k)})</span> : null}: <span className="dim">{i.text}</span>
          </li>
        ))}
      </ul>
      {awake && usable.length > 0 && left > 0 ? (
        <>
          <p className="dim line">Using something counts as one of your {left} action{left === 1 ? "" : "s"} left in this scene.</p>
          <Pick
            action={action}
            name="action"
            confirm="Use it"
            empty="Tick something to use"
            pendingText="Using..."
            options={[...new Map(usable.map((i) => [i.id, i])).values()].map((i) => ({ id: `use:${i.id}`, title: `Use the ${i.name}`, sub: i.text }))}
          />
        </>
      ) : (
        usable.length > 0 && <p className="dim">{awake ? "You've used your actions for this scene." : "You can't use anything right now."}</p>
      )}
    </>
  );
}

/** The Journal pop-up: clues, kit and lore. */
export function JournalBody({ journal }: { journal: JournalEntry[] }) {
  if (!journal.length) return <p className="dim">Nothing yet. Use the Look and Talk tabs to find things out.</p>;
  const part = (kind: JournalEntry["kind"], title: string) => {
    const list = journal.filter((j) => j.kind === kind);
    if (!list.length) return null;
    return (
      <>
        <p className="line"><b>{title}</b></p>
        <ul className="done-list">
          {list.map((j, k) => (
            <li key={k}>
              {j.text} <span className="dim">({j.by})</span>
            </li>
          ))}
        </ul>
      </>
    );
  };
  return (
    <>
      {part("clue", "Clues")}
      {part("item", "Found")}
      {part("lore", "Lore")}
    </>
  );
}

/** The pop-ups after a Look, Talk or Kit action: the dice, then what you found. */
export function actionSteps(a: ActionLog, where: "adventure" | "low_tide" = "adventure"): ResultStep[] {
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
            {a.journal.kind === "item" ? "Added to the Kit" : where === "low_tide" ? "Noted" : "Added to the Journal"}: {a.journal.text}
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


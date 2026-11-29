import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Screen } from "@/components/Screen";
import { BottomBar } from "@/components/BottomBar";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Pick } from "@/components/Pick";
import { ArtModal, ResultSequence } from "@/components/Overlay";
import { requireUser } from "@/lib/auth";
import { loadHome } from "@/lib/lowtide";
import { getScene } from "@/engine/adventure";
import { ARRIVAL_TEXT, LOW_TIDE, lowTideSeat, PACK_SIZE, STASH_SIZE, visitState, type Room } from "@/engine/lowtide";
import { sceneMusic } from "@/engine/music";
import { actionSteps, JournalBody, ProbePanel, type Tab } from "../../../adventures/[id]/Explore";
import { Tabs } from "../../../adventures/[id]/Tabs";
import { closeLowTide, leaveLowTide, lowTideAct, moveStash } from "../../lowtide-actions";

export const dynamic = "force-dynamic";

/**
 * The Low Tide between adventures: Bao's bar and Rafa's workshop, with Talk,
 * Look, the stash (workshop only) and what you've learned aboard.
 */
export default async function LowTidePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ room?: string; tab?: string; act?: string; arrived?: string; e?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { user } = await requireUser();
  const r = await loadHome(id, user.id);
  if (!r) notFound();
  const { ch } = r;
  if (ch.where !== "low_tide") redirect(`/characters/${id}`);

  const room: Room = q.room === "workshop" ? "workshop" : "bar";
  const scene = getScene(LOW_TIDE, room);
  const seat = lowTideSeat(ch.choices, ch.scars);
  const state = visitState(ch.lowTide, room, seat);

  const tabs: { id: Tab; label: string }[] = [{ id: "talk", label: "Talk" }];
  if (scene.look?.length) tabs.push({ id: "look", label: "Look" });
  if (room === "workshop") tabs.push({ id: "stash", label: "Locker" });
  if (ch.lowTide.journal.length) tabs.push({ id: "notes", label: "Notes" });
  const tab: Tab = tabs.some((t) => t.id === q.tab) ? (q.tab as Tab) : "talk";
  const actIn = (t: Tab) => lowTideAct.bind(null, id, room, t);

  const last = ch.lowTide.last && String(ch.lowTide.last.n) === q.act ? ch.lowTide.last.log : undefined;
  const arrival = r.arrived ? "boat" : q.arrived === "drone" ? "drone" : undefined;

  return (
    <Screen
      art={scene.art}
      music={sceneMusic(scene)}
      title={scene.title}
      status={ch.name}
      overlay={
        last ? (
          <ResultSequence steps={actionSteps(last, "low_tide")} action={closeLowTide.bind(null, id, room, tab)} finalLabel="Continue" />
        ) : arrival ? (
          <ArtModal
            title="Back aboard"
            foot={
              <>
                <span />
                <Link className="btnlike" href={`/characters/${id}/low-tide`}>Continue</Link>
              </>
            }
          >
            <div className="art-modal-body">
              {ARRIVAL_TEXT[arrival].split("\n\n").map((p, k) => (
                <p key={k}>{p}</p>
              ))}
            </div>
          </ArtModal>
        ) : undefined
      }
    >
      <p>{scene.text}</p>
      {q.e && <p className="error" role="alert">{q.e}</p>}
      <Tabs
        tabs={tabs}
        initial={tab}
        panels={{
          talk: <ProbePanel kind="talk" module={LOW_TIDE} scene={scene} state={state} seats={[seat]} me={seat} action={actIn("talk")} aboard />,
          look: <ProbePanel kind="look" module={LOW_TIDE} scene={scene} state={state} seats={[seat]} me={seat} action={actIn("look")} aboard />,
          stash: (
            <>
              <p className="line">
                Your pack goes on every adventure ({ch.pack.length}/{PACK_SIZE}). The locker stays aboard ({ch.stash.length}/{STASH_SIZE}). Tick
                things to move them across.
              </p>
              {ch.pack.length + ch.stash.length ? (
                <Pick
                  action={moveStash.bind(null, id)}
                  name="item"
                  multiple
                  confirm="Move {n} thing{s}"
                  empty="Tick things to move"
                  pendingText="Moving..."
                  options={[
                    ...ch.pack.map((it, k) => ({ id: `p${k}`, title: it.name, sub: `In your pack. ${it.text}` })),
                    ...ch.stash.map((it, k) => ({ id: `s${k}`, title: it.name, sub: `In the locker. ${it.text}` })),
                  ]}
                />
              ) : (
                <p className="dim">Your pack and the locker are both empty.</p>
              )}
            </>
          ),
          notes: <JournalBody journal={ch.lowTide.journal} />,
        }}
      />
      <BottomBar>
        <Link className="btn" href={`/characters/${id}/low-tide?room=${room === "bar" ? "workshop" : "bar"}`}>
          {room === "bar" ? "Climb down to the workshop" : "Climb up to the bar"}
        </Link>
        <div className="bar-row">
          <Link className="link" href={`/characters/${id}`}>&lt; {ch.name}</Link>
          <ConfirmButton action={leaveLowTide.bind(null, id)} label="Go ashore" armedLabel="Tap again: Rafa runs you to Lam Rua" pendingText="Rowing..." />
        </div>
      </BottomBar>
    </Screen>
  );
}

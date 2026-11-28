"use client";

import { SKILLS } from "@/engine/srd/core";

import { useState, useTransition } from "react";
import { Pick } from "@/components/Pick";
import { SheetView } from "@/components/SheetView";
import { buildCharacter, PREMADES, type CharacterChoices } from "@/engine/character";
import { SPECIES } from "@/engine/srd/species";
import { CLASSES } from "@/engine/srd/classes";
import { BACKGROUNDS } from "@/engine/srd/backgrounds";
import { createCharacter } from "../actions";
import { LookPicker } from "@/components/LookPicker";
import { StatPicker } from "@/components/StatPicker";
import { cleanLook } from "@/engine/looks";

type Step = "start" | "species" | "variant" | "class" | "background" | "stats" | "name" | "look" | "review";

export function Builder() {
  const [step, setStep] = useState<Step>("start");
  const [c, setC] = useState<Partial<CharacterChoices>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const species = SPECIES.find((s) => s.id === c.speciesId);
  const pick = (patch: Partial<CharacterChoices>, next: Step) => {
    setC((prev) => ({ ...prev, ...patch }));
    setStep(next);
    setError(null);
    window.scrollTo(0, 0);
  };
  const back = (to: Step) => (
    <button className="linkbtn" type="button" onClick={() => setStep(to)}>&lt; Back</button>
  );

  if (step === "start") {
    return (
      <>
        <p>Build your own hero, or grab a ready-made one and go.</p>
        <Pick
          key={step}
          layout="grid"
          options={[
            { id: "own", title: "Build my own", sub: "Choose what you are, your class and your past, step by step." },
            ...PREMADES.map((p) => ({ id: p.name, title: p.name, sub: `Ready-made hero. ${p.tagline}` })),
          ]}
          confirm="Next"
          onConfirm={([id]) => {
            if (id === "own") return pick({}, "species");
            const pre = PREMADES.find((p) => p.name === id);
            if (pre) {
              const { tagline: _t, ...choices } = pre;
              void _t;
              pick(choices, "name");
            }
          }}
        />
      </>
    );
  }

  if (step === "species") {
    return (
      <>
        <p>Step 1 of 6. What are you?</p>
        <Pick
          key={step}
          layout="grid"
          options={SPECIES.map((s) => ({ id: s.id, title: s.name, sub: s.blurb, image: `/builder/${s.id}.png`, details: [`Looks: ${s.looks}`] }))}
          initial={c.speciesId ? [c.speciesId] : []}
          confirm="Next"
          onConfirm={([id]) => {
            const sp = SPECIES.find((x) => x.id === id);
            pick(id === c.speciesId ? { speciesId: id } : { speciesId: id, variantId: undefined }, sp?.variants ? "variant" : "class");
          }}
          footer={back("start")}
        />
      </>
    );
  }

  if (step === "variant" && species?.variants) {
    return (
      <>
        <p>Step 1 of 6. Choose your {species.variantLabel?.toLowerCase()}.</p>
        <Pick
          key={step}
          layout="grid"
          options={species.variants.map((v) => ({ id: v.id, title: v.name, sub: v.note }))}
          initial={c.variantId ? [c.variantId] : []}
          confirm="Next"
          onConfirm={([id]) => pick({ variantId: id }, "class")}
          footer={back("species")}
        />
      </>
    );
  }

  if (step === "class") {
    return (
      <>
        <p>Step 2 of 6. How do you fight?</p>
        <Pick
          key={step}
          layout="grid"
          options={CLASSES.map((k) => ({ id: k.id, title: k.name, sub: k.blurb, className: `only-${k.id}`, image: `/builder/${k.id}.png`, details: [`Looks: ${k.looks}`, `Plays: ${k.plays}`] }))}
          initial={c.classId ? [c.classId] : []}
          confirm="Next"
          onConfirm={([id]) => pick({ classId: id, ...(id !== c.classId ? { base: undefined } : {}) } as Partial<CharacterChoices>, "background")}
          footer={back(species?.variants ? "variant" : "species")}
        />
      </>
    );
  }

  if (step === "background") {
    return (
      <>
        <p>Step 3 of 6. What did you do before all this?</p>
        <Pick
          key={step}
          layout="grid"
          options={BACKGROUNDS.map((b) => ({ id: b.id, title: b.name, sub: b.blurb, details: [`Good at: ${b.skills.map((k) => SKILLS[k].name).join(", ")}. Starts with: ${b.tool}.`] }))}
          initial={c.backgroundId ? [c.backgroundId] : []}
          confirm="Next"
          onConfirm={([id]) => pick({ backgroundId: id } as Partial<CharacterChoices>, "stats")}
          footer={back("class")}
        />
      </>
    );
  }

  if (step === "stats" && c.classId && c.backgroundId) {
    return (
      <>
        <p>Step 4 of 6. Set your ability scores, or keep the recommended ones for your class.</p>
        <StatPicker classId={c.classId} backgroundId={c.backgroundId} initial={c.base} onConfirm={(base) => pick({ base }, "name")} footer={back("background")} />
      </>
    );
  }

  if (step === "name") {
    return (
      <form
        className="fill"
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name") ?? "");
          try {
            buildCharacter({ ...(c as CharacterChoices), name });
            pick({ name }, "look");
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <p>Step 5 of 6. What do they call you?</p>
        <label htmlFor="name">Character name</label>
        <input id="name" name="name" type="text" defaultValue={c.name ?? ""} required minLength={2} maxLength={30} autoFocus />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="sticky-confirm">
          <button className="btn" type="submit">Next</button>
          <div className="bar-back">{back(c.backgroundId && !PREMADES.some((p) => p.name === c.name) ? "stats" : "start")}</div>
        </div>
      </form>
    );
  }

  if (step === "look") {
    return (
      <>
        <p>Step 6 of 6. How do you look? The game paints your portrait from this.</p>
        <LookPicker
          initial={cleanLook(c.look, c as CharacterChoices)}
          confirm="Next"
          onConfirm={(look) => pick({ look }, "review")}
          note="You can repaint from your character sheet, once every 72 hours."
          footer={back("name")}
        />
      </>
    );
  }

  // Review
  let sheet;
  try {
    sheet = buildCharacter(c as CharacterChoices);
  } catch (err) {
    return <p className="error">{(err as Error).message}</p>;
  }
  return (
    <div className="fill">
      <h2>{sheet.name}</h2>
      <SheetView sheet={sheet} />
      {error && <p className="error" role="alert">{error}</p>}
      <p className="dim line">Saving also paints your pixel-art portrait. It takes about half a minute.</p>
      <div className="sticky-confirm">
        <button
          className="btn"
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await createCharacter(c as CharacterChoices);
              if (res?.error) setError(res.error);
            })
          }
        >
          {pending ? "Saving..." : "Save character"}
        </button>
        <div className="bar-back">{back("look")}</div>
      </div>
    </div>
  );
}

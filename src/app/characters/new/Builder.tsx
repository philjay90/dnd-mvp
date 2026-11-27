"use client";

import { useState, useTransition } from "react";
import { Choices } from "@/components/Screen";
import { SheetView } from "@/components/SheetView";
import { buildCharacter, PREMADES, type CharacterChoices } from "@/engine/character";
import { SPECIES } from "@/engine/srd/species";
import { CLASSES } from "@/engine/srd/classes";
import { BACKGROUNDS } from "@/engine/srd/backgrounds";
import { createCharacter } from "../actions";

type Step = "start" | "species" | "variant" | "class" | "background" | "name" | "review";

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
        <Choices>
          <li><button type="button" onClick={() => pick({}, "species")}>Build my own<span className="sub" /></button></li>
        </Choices>
        <h2>Quick picks</h2>
        <Choices>
          {PREMADES.map(({ tagline, ...p }) => (
            <li key={p.name}>
              <button type="button" onClick={() => pick(p, "name")}>
                <span>{p.name}<span className="sub">{tagline}</span></span>
              </button>
            </li>
          ))}
        </Choices>
      </>
    );
  }

  if (step === "species") {
    return (
      <>
        <p>Step 1 of 4. What are you?</p>
        <Choices>
          {SPECIES.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => pick({ speciesId: s.id, variantId: undefined }, s.variants ? "variant" : "class")}>
                <span>{s.name}<span className="sub">{s.blurb}</span></span>
              </button>
            </li>
          ))}
        </Choices>
        {back("start")}
      </>
    );
  }

  if (step === "variant" && species?.variants) {
    return (
      <>
        <p>Step 1 of 4. Choose your {species.variantLabel?.toLowerCase()}.</p>
        <Choices>
          {species.variants.map((v) => (
            <li key={v.id}>
              <button type="button" onClick={() => pick({ variantId: v.id }, "class")}>
                <span>{v.name}<span className="sub">{v.note}</span></span>
              </button>
            </li>
          ))}
        </Choices>
        {back("species")}
      </>
    );
  }

  if (step === "class") {
    return (
      <>
        <p>Step 2 of 4. How do you fight?</p>
        <Choices>
          {CLASSES.map((k) => (
            <li key={k.id}>
              <button type="button" onClick={() => pick({ classId: k.id }, "background")}>
                <span>{k.name}<span className="sub">{k.blurb}</span></span>
              </button>
            </li>
          ))}
        </Choices>
        {back(species?.variants ? "variant" : "species")}
      </>
    );
  }

  if (step === "background") {
    return (
      <>
        <p>Step 3 of 4. What did you do before adventuring?</p>
        <Choices>
          {BACKGROUNDS.map((b) => (
            <li key={b.id}>
              <button type="button" onClick={() => pick({ backgroundId: b.id }, "name")}>
                <span>{b.name}<span className="sub">{b.blurb}</span></span>
              </button>
            </li>
          ))}
        </Choices>
        {back("class")}
      </>
    );
  }

  if (step === "name") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name") ?? "");
          try {
            buildCharacter({ ...(c as CharacterChoices), name });
            pick({ name }, "review");
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <p>Step 4 of 4. What do they call you?</p>
        <label htmlFor="name">Character name</label>
        <input id="name" name="name" type="text" defaultValue={c.name ?? ""} required minLength={2} maxLength={30} autoFocus />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button className="btn" type="submit">Next</button>
          {back(c.backgroundId && !PREMADES.some((p) => p.name === c.name) ? "background" : "start")}
        </div>
      </form>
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
    <>
      <h2>{sheet.name}</h2>
      <SheetView sheet={sheet} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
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
        {back("name")}
      </div>
    </>
  );
}

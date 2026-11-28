import { describe, expect, it } from "vitest";
import { sceneMusic } from "../src/engine/music";
import { THEMES } from "../src/lib/ambient";
import { DEAD_SIGNAL } from "../src/engine/modules/dead-signal";
import { TUTORIAL } from "../src/engine/modules/tutorial";

describe("scene music", () => {
  it("fights always get the fight theme", () => {
    expect(sceneMusic({ title: "Basement", lighting: "underground", fight: {} as never })).toBe("fight");
  });
  it("spots underground places from the lighting and picture notes", () => {
    expect(sceneMusic({ title: "Pump room", lighting: "underground, no sky, red emergency lights" })).toBe("underground");
    expect(sceneMusic({ title: "Old tunnel", lighting: "torchlight" })).toBe("underground");
    expect(sceneMusic({ title: "Market", lighting: "outdoor, dusk", imagePrompt: "a floating market" })).toBe("public");
  });
  it("lets a scene choose its own music", () => {
    expect(sceneMusic({ title: "Cellar", music: "public" })).toBe("public");
  });
  it("every theme is playable", () => {
    for (const t of Object.values(THEMES)) {
      expect(t.chords.length).toBeGreaterThan(0);
      expect(t.scale.length).toBeGreaterThan(0);
      expect(t.bar).toBeGreaterThan(0);
    }
  });
  it("built-in adventures: fights, underground rooms and the rest", () => {
    const pick = (title: string) => sceneMusic(DEAD_SIGNAL.scenes.find((s) => s.title === title)!);
    expect(pick("The Low Tide")).toBe("public");
    expect(pick("Flooded Corridor")).toBe("underground");
    expect(pick("The Warden")).toBe("fight");
    const tut = (id: string) => sceneMusic(TUTORIAL.scenes.find((s) => s.id === id)!);
    expect(tut("deck")).toBe("public");
    expect(tut("workshop")).toBe("underground");
    expect(tut("shelves")).toBe("underground");
    expect(sceneMusic({ title: "The Low Tide", lighting: "bar inside the hull of a half-sunk submarine, below decks" })).toBe("public");
    expect(sceneMusic({ title: "Hold", lighting: "a cramped engine room below decks" })).toBe("underground");
  });
});

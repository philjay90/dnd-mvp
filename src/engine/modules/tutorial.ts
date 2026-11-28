/**
 * "Last Boat to Shore": the short solo tutorial every new character plays.
 * The Low Tide floats a mile out in the bay; to reach land the character
 * has to talk their way into a boat, survive something in the water, and
 * (if curious) find a stim pen on the way. Each scene teaches one mechanic,
 * with a TIP line the player can skim.
 *
 * Not offered in the party adventure list (see MODULES in dead-signal.ts).
 */
import type { AdventureModule } from "../adventure";

export const TUTORIAL_ID = "tutorial";

export const TUTORIAL: AdventureModule = {
  id: TUTORIAL_ID,
  title: "Last Boat to Shore",
  blurb: "The Low Tide floats a mile out in the bay, and the last ferry has gone. Find your way to land.",
  maxTurns: 10,
  start: "deck",
  scenes: [
    {
      id: "deck",
      title: "The Low Tide",
      art: "/art/bar.png",
      lighting: "indoor, a tiny noodle counter inside a sleek white submarine hull, morning, warm lantern light, no sky",
      text:
        "You wake in a hammock on the deck of the Low Tide, a half-sunk old submarine turned floating bar, moored a mile out in the bay. Solar-panel rafts bob on ropes beside it. The lights of Lam Rua twinkle on the far shore, and the last ferry is a dot on the water. Inside, at the four-stool noodle counter, Auntie Bao stirs a pot over charcoal while an old valve radio crackles. She owns the place, and there isn't a screen on board. \"Morning, sleepyhead. Soup's hot.\" She points her ladle at the shore. \"Want to go back to all that noise? You'll need a boat. I like you, but nobody here gets anything for free. Not anymore.\"\n\nTIP: Tick a choice, then press the button below to confirm. Choices with a dice number need a roll: your skills are added to it. With friends, the party votes and the majority wins.",
      choices: [
        { id: "ask", label: "Ask Auntie Bao to lend you a boat", tags: ["kind", "bold"],
          check: { kind: "persuasion", dc: 10, who: "best" },
          success: { text: "She laughs and scribbles a note with a pencil stub. On paper, of course. \"Rafa in the workshop owes me. Show him this.\" Rafa will help you for free now.", goto: "workshop", effects: { setFlag: "note" } },
          failure: { text: "\"Lend? Ha!\" She points at the hatch to the workshop below deck. \"Ask Rafa. Bring something to trade.\"", goto: "workshop" } },
        { id: "down", label: "Climb down to the workshop yourself", tags: ["cautious", "curious"],
          success: { text: "You climb down the ladder into the hull, where the smell of solder and fish takes over.", goto: "workshop" } },
        { id: "fighter", label: "Arm-wrestle a dock hand for his battery", classOnly: "fighter", tags: ["bold"],
          check: { kind: "athletics", dc: 10, who: "best" },
          success: { text: "Your exo frame whines, his arm hits the table, and the bar cheers. He tosses you a boat battery.", goto: "workshop", effects: { setFlag: "battery" } },
          failure: { text: "He wins, laughing, and rubs it in. Your shoulder aches all the way down the ladder.", goto: "workshop", effects: { damage: "1d4", damageTo: "roller" } } },
        { id: "rogue", label: "Lift the battery from the bar's back room", classOnly: "rogue", tags: ["sly", "greedy"],
          check: { kind: "sleight_of_hand", dc: 10, who: "best" },
          success: { text: "Nobody sees a thing. You stroll to the hatch with a boat battery under your jacket.", goto: "workshop", effects: { setFlag: "battery" } },
          failure: { text: "Auntie Bao catches your wrist without even looking up from her pot. \"Nice try. I left the world to get away from thieves.\" She shoos you down to the workshop, battery-less.", goto: "workshop" } },
        { id: "cleric", label: "Patch up the fisherman's cut hand", classOnly: "cleric", tags: ["kind"],
          check: { kind: "medicine", dc: 10, who: "best" },
          success: { text: "A puff of nanites and the cut seals. Grateful, he hands you the spare battery from his boat.", goto: "workshop", effects: { setFlag: "battery" } },
          failure: { text: "He flinches away from the injector. \"Keep that thing off me.\"", goto: "workshop" } },
        { id: "wizard", label: "Hack the jukebox and pull its battery", classOnly: "wizard", tags: ["curious", "sly"],
          check: { kind: "arcana", dc: 10, who: "best" },
          success: { text: "The jukebox dies mid-song and pops open. A boat battery, perfectly good. Nobody liked that song anyway.", goto: "workshop", effects: { setFlag: "battery" } },
          failure: { text: "The jukebox shocks you and starts playing the same song even louder.", goto: "workshop", effects: { damage: "1d4", damageTo: "roller" } } },
      ],
    },
    {
      id: "workshop",
      title: "Rafa's Workshop",
      music: "underground",
      art: "/art/workshop.png",
      lighting: "indoor, a tidy workshop inside a white submarine hull, night, a single warm work lamp, no sky",
      text:
        "Down in the old engine room, Rafa, a Facer mechanic with a patient human face and oil to the elbows, sits among half-built boats in a bright, tidy bay of curved white panels. \"A motor skiff? I can rig one, if someone brings me a battery. Otherwise you can help me lash together a raft and paddle.\" Shelves of parts line the walls, and an old diving suit hangs in the corner.\n\nTIP: The game remembers what you did earlier. Some choices only appear because of something you found or did. The one marked with your class only you can see.",
      choices: [
        { id: "battery", label: "Hand Rafa the battery", requiresFlag: "battery", tags: ["bold", "cautious"],
          success: { text: "Rafa wires it into a battered skiff. The motor coughs, then purrs. \"Go on, then.\"", goto: "launch", effects: { setFlag: "skiff" } } },
        { id: "note", label: "Show Rafa Auntie Bao's note", requiresFlag: "note", tags: ["kind"],
          success: { text: "He reads it and sighs. \"She never forgets.\" He digs out an old spare battery and rigs the skiff for you.", goto: "launch", effects: { setFlag: "skiff" } } },
        { id: "raft", label: "Help Rafa build a raft", tags: ["kind", "bold"],
          check: { kind: "athletics", dc: 10, who: "all" },
          success: { text: "A few hours of lashing barrels and planks, and you have something that floats. Rafa hands you a paddle.", goto: "launch" },
          failure: { text: "A hammer meets a thumb. The raft gets built anyway, slightly lopsided.", goto: "launch", effects: { damage: "1d4", damageTo: "roller" } } },
        { id: "search", label: "Poke around the junk shelves", tags: ["curious", "greedy"],
          check: { kind: "perception", dc: 11, who: "best" },
          success: { text: "Tucked in the diving suit's chest pocket: a sealed stim pen, still good. It's yours now.", goto: "shelves", effects: { setFlag: "stim" } },
          failure: { text: "Loose bolts, a broken radio, a jar of something that moves. Nothing useful.", goto: "shelves" } },
      ],
    },
    {
      id: "shelves",
      title: "Rafa's Workshop",
      music: "underground",
      art: "/art/workshop.png",
      lighting: "indoor, a tidy workshop inside a white submarine hull, night, a single warm work lamp, no sky",
      text: "Rafa raises an eyebrow. \"Done poking around? Then let's get you on the water.\"\n\nTIP: Being curious pays off. Searching, reading and asking questions often turns up useful things.",
      choices: [
        { id: "battery", label: "Hand Rafa the battery", requiresFlag: "battery", tags: ["bold", "cautious"],
          success: { text: "Rafa wires it into a battered skiff. The motor coughs, then purrs. \"Go on, then.\"", goto: "launch", effects: { setFlag: "skiff" } } },
        { id: "note", label: "Show Rafa Auntie Bao's note", requiresFlag: "note", tags: ["kind"],
          success: { text: "He reads it and sighs. \"She never forgets.\" He digs out an old spare battery and rigs the skiff for you.", goto: "launch", effects: { setFlag: "skiff" } } },
        { id: "raft", label: "Help Rafa build a raft", tags: ["kind", "bold"],
          check: { kind: "athletics", dc: 10, who: "all" },
          success: { text: "A few hours of lashing barrels and planks, and you have something that floats. Rafa hands you a paddle.", goto: "launch" },
          failure: { text: "A hammer meets a thumb. The raft gets built anyway, slightly lopsided.", goto: "launch", effects: { damage: "1d4", damageTo: "roller" } } },
        { id: "barter", label: "Talk Rafa into a deal", tags: ["sly", "greedy"],
          check: { kind: "persuasion", dc: 12, who: "best" },
          success: { text: "\"Fine. Bring me something nice from shore one day.\" He rigs the skiff with his own battery.", goto: "launch", effects: { setFlag: "skiff" } },
          failure: { text: "\"No battery, no motor.\" You end up building a raft with him anyway.", goto: "launch" } },
      ],
    },
    {
      id: "launch",
      title: "Into the Bay",
      art: "/art/raft.png",
      flagArt: { flag: "skiff", art: "/art/skiff.png" },
      lighting: "open water in a tropical bay, night, moonlight, distant shore lights",
      text:
        "You push off from the Low Tide. Halfway across, the water goes still. Something big scrapes along the bottom of your boat, and a pair of stalked eyes rises out of the dark water.\n\nTIP: Before most fights you get a chance to avoid or soften them. This time there's no avoiding it, but how you start matters.",
      choices: [
        { id: "speed", label: "Gun the motor and hit it head-on", requiresFlag: "skiff", tags: ["bold"],
          check: { kind: "save:dex", dc: 12, who: "best" },
          success: { text: "The skiff slams into it and knocks it off balance. It comes back angry, but hurt.", goto: "fight" },
          failure: { text: "You miss, and it nearly flips the skiff. Water everywhere.", goto: "fight", effects: { damage: "1d4", damageTo: "party" } } },
        { id: "ready", label: "Ready your weapon and wait for it", tags: ["cautious"],
          success: { text: "You brace, weapon up. The water bulges.", goto: "fight" } },
        { id: "lure", label: "Throw your leftover fish away from the boat", tags: ["sly", "kind"],
          check: { kind: "animal_handling", dc: 12, who: "best" },
          success: { text: "It turns for the fish, and you get a clean look at its soft underside before it comes for you.", goto: "fight" },
          failure: { text: "It ignores the fish and grabs the edge of the boat.", goto: "fight", effects: { damage: "1d4", damageTo: "roller" } } },
      ],
    },
    {
      id: "fight",
      title: "Something in the Water",
      art: "/art/raft.png",
      flagArt: { flag: "skiff", art: "/art/skiff.png" },
      lighting: "open water in a tropical bay, night, moonlight, distant shore lights",
      text:
        "A reef crab the size of a car heaves itself onto your boat, claws snapping.\n\nTIP: In a fight you pick a PLAN each turn, and the game plays out the next two rounds of combat. Then you choose again. If you drop to 0 HP you're knocked out, not killed.",
      choices: [],
      fight: {
        enemies: [{ monster: "reef_crab", name: "Reef Crab", count: 2 }],
        win: { text: "The crab slides back into the dark water, one claw short. You catch your breath and keep going.", goto: "shallows" },
        lose: { text: "A claw catches you and everything goes dark.", goto: "washed" },
      },
    },
    {
      id: "shallows",
      title: "The Shallows",
      art: "/art/bay.png",
      lighting: "shallow water near a tropical beach, night, lantern light from stilt houses",
      text:
        "The shore lights grow bigger. Stilt houses, fishing boats, the smell of grilled fish. You're bruised, but almost there.\n\nTIP: Healing between fights matters. Items you find can be used when the moment is right.",
      choices: [
        { id: "stim", label: "Use the stim pen you found", requiresFlag: "stim", tags: ["cautious"],
          success: { text: "A sharp sting, then warmth. Your cuts close and your head clears.", goto: "shore", effects: { heal: 10 } } },
        { id: "paddle", label: "Push on to the beach", tags: ["bold"],
          success: { text: "You ground the boat on the sand and climb out.", goto: "shore" } },
        { id: "rest", label: "Drift a while and get your breath back", tags: ["cautious", "kind"],
          success: { text: "You float under the stars for a bit before heading in. It helps.", goto: "shore", effects: { rest: "short" } } },
      ],
    },
    {
      id: "shore",
      title: "Lam Rua Landing",
      art: "/art/paddies.png",
      ending: "victory",
      text: "You step onto the beach at Lam Rua. Behind you, the Low Tide glows far out on the bay. Ahead, the paddies, the jungle and the silent old war machines. You're ready. Find your friends and start an adventure.",
      choices: [],
    },
    {
      id: "washed",
      title: "Washed Ashore",
      art: "/art/paddies.png",
      ending: "defeat",
      text: "You wake up on the beach at Lam Rua with a fisherman shaking your shoulder. \"The crabs got you, eh? Happens to everyone once.\" You're ashore, and no worse for it. Find your friends and start an adventure.",
      choices: [],
    },
  ],
};

/**
 * "Last Boat to Shore": the short solo tutorial every new character plays.
 * The Low Tide floats a mile out in the bay; to reach land the character
 * has to talk their way into a boat, survive something in the water, and
 * (if curious) find a stim pen on the way. Each scene teaches one mechanic,
 * including Look and Talk (personal actions beside the vote).
 *
 * The lore lines here are PLACEHOLDERS until Phil world-builds.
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
  items: [{ id: "stim", name: "Stim pen", text: "A sealed shot of healing nanites. Heals 10 HP.", use: { heal: 10 } }],
  scenes: [
    {
      id: "deck",
      title: "The Low Tide",
      art: "/art/bar.png",
      lighting: "indoor, a tiny noodle counter inside a sleek white submarine hull, morning, warm lantern light, no sky",
      text:
        "You wake in a hammock on the deck of the Low Tide. A mile of dark water lies between you and the lights of Lam Rua, and the last ferry is already a dot. Inside, Auntie Bao stirs a pot over charcoal while the radio crackles through a song older than she is. \"Morning, sleepyhead. Soup's hot.\" She waves her ladle at the shore. \"Want to go back to all that? You'll need a boat. I like you, but nothing out here is free.\"\n\nTIP: Tick a choice, then press the button below to confirm. Choices with a dice number need a roll: your skills are added to it. With friends, the party votes and the majority wins.\n\nTIP: The Look and Talk tabs let you search and ask questions on your own, without using up a turn. You get two per scene. What you learn goes in the Journal (in the menu).",
      talk: {
        npc: "Auntie Bao",
        topics: [
          { id: "boat", label: "Ask about the Low Tide",
            success: { text: "She pats the curved white wall. \"She was built to sink ships. Now she feeds people. Better job.\" That's all you get.", journal: { kind: "lore", text: "The Low Tide was a warship once. Auntie Bao turned it into a noodle bar." } } },
          { id: "why", label: "Ask why she lives all the way out here",
            check: { kind: "insight", dc: 12 },
            success: { text: "She keeps stirring, but her eyes go to the shore lights. \"Out here nobody sends me messages. Nobody watches. The sea doesn't want anything from me.\"", journal: { kind: "lore", text: "Auntie Bao left the shore to get away from screens and being watched. Something on land still bothers her." } },
            failure: { text: "\"Fresh air.\" She bangs the ladle on the pot. \"Eat your soup.\"" } },
          { id: "water", label: "Ask if the crossing is safe",
            success: { text: "\"Safe enough. The crabs come up when the water goes still. They'll chase anything that smells like dinner.\"", journal: { kind: "clue", text: "Reef crabs chase food. A fish thrown the right way could buy you a moment." }, edge: "animal_handling" } },
        ],
      },
      look: [
        { id: "radio", label: "Listen to the old valve radio",
          check: { kind: "arcana", dc: 10 },
          success: { text: "You nudge the dial past the song. Fishermen on the fleet channel, laughing about a boat that hit something big in the bay last night.", journal: { kind: "lore", text: "The fishing fleet talks on an old radio channel. Something big is moving in the bay." } },
          failure: { text: "Static, then the same old song." } },
        { id: "calendar", label: "Something odd about the paper calendar", hidden: 12,
          success: { text: "Every ferry day this month is crossed out in pencil, except today's. The last ferry is a habit she keeps track of, whether she rides it or not.", journal: { kind: "lore", text: "Auntie Bao marks every ferry on a paper calendar. She never takes one." } } },
      ],
      choices: [
        { id: "ask", label: "Ask Auntie Bao to lend you a boat", tags: ["kind", "bold"],
          check: { kind: "persuasion", dc: 10, who: "best" },
          success: { text: "She laughs, tears a corner off an old paper calendar and scribbles on it with a pencil stub. \"Rafa in the workshop owes me. Show him this.\" Rafa will help you for free now.", goto: "workshop", effects: { setFlag: "note" } },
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
          failure: { text: "Auntie Bao catches your wrist without even looking up from her pot. \"Thirty years I've run this place. You think I can't hear the back room door?\" She shoos you down to the workshop, battery-less.", goto: "workshop" } },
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
        "Down in the old engine room, Rafa looks up from a half-built motor and smiles, a beat too late, the way Facers do. \"A motor skiff? I can rig one, if someone brings me a battery. Otherwise you can help me lash together a raft and paddle.\" An old diving suit hangs in the corner, watching over shelves of parts.\n\nTIP: The game remembers what you did earlier. Some choices only appear because of something you found or did. The one marked with your class only you can see.",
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
      look: [
        { id: "suit", label: "Search the old diving suit",
          check: { kind: "perception", dc: 11 },
          success: { text: "Tucked in the diving suit's chest pocket: a sealed stim pen, still good. It's yours now.", item: "stim" },
          failure: { text: "Loose bolts, a broken radio, a jar of something that moves. Nothing useful." } },
        { id: "panel", label: "A hull panel that doesn't sit flush", hidden: 13,
          success: { text: "Behind it, a faded photo of the Low Tide under way, gun turrets and all, with a crew lined up on deck. One face has been scratched out.", journal: { kind: "lore", text: "An old photo shows the Low Tide as a working warship with a full crew. Someone scratched one face out." } } },
      ],
      talk: {
        npc: "Rafa",
        topics: [
          { id: "bao", label: "Ask how he knows Auntie Bao",
            success: { text: "\"She pulled me out of the water.\" He smiles that late smile. \"Didn't ask what I was. Most people ask.\"", journal: { kind: "lore", text: "Rafa is a Facer. Auntie Bao rescued him from the sea and never asked questions." } } },
          { id: "motor", label: "Ask where all these parts come from",
            check: { kind: "insight", dc: 11 },
            success: { text: "He hesitates. \"The Authority drops things. Drones, mostly. They never come looking.\" He doesn't sound sure about that last part.", journal: { kind: "lore", text: "Rafa salvages parts from crashed Authority drones. He worries someone will come looking." } },
            failure: { text: "\"Here and there.\" He goes back to his motor." } },
        ],
      },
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
        "The shore lights grow bigger. Stilt houses, fishing boats, the smell of grilled fish. You're bruised, but almost there.\n\nTIP: Healing between fights matters. Items you find go in your Kit, at the bottom of the Look tab (the Kit tab in a fight). Using one counts as one of your actions.",
      choices: [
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

/**
 * "Last Boat to Shore": the short solo tutorial every new character plays.
 * The Low Tide floats a mile out in the bay and the ferry has gone. Nobody
 * hands the player a quest: talking to Auntie Bao, Tam and Rafa is how they
 * find out why the crossing is dangerous and what a boat would need. The
 * core path is still short (deck, workshop, the bay, a fight, the shore), and
 * a player who just votes gets ashore on a raft. Those who dig get more:
 * follow-up questions that only appear after an earlier answer, edges for
 * the crossing, a motor skiff instead of a raft, and lore.
 *
 * Players get more Look/Talk actions per scene here than in a normal
 * adventure (actionsPerScene), so digging is never cut short.
 *
 * Lore lines that go beyond the world file are PLACEHOLDERS until Phil
 * world-builds (Bao's and Rafa's secrets are left vague on purpose).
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
  actionsPerScene: 4,
  start: "deck",
  items: [{ id: "stim", name: "Stim pen", text: "A sealed shot of healing nanites. Heals 10 HP.", use: { heal: 10 } }],
  scenes: [
    {
      id: "deck",
      title: "The Low Tide",
      art: "/art/bar.png",
      lighting: "indoor, a tiny noodle counter inside a sleek white submarine hull, morning, warm lantern light, no sky",
      text:
        "You wake in a hammock on the deck of the Low Tide. A mile of flat, glassy water lies between you and the lights of Lam Rua. Inside, Auntie Bao stirs a pot over charcoal while an old valve radio hums a song older than she is. At the end of the counter a fisherman in a damp shirt holds a bandaged hand to his chest and stares at the water as if it owes him money. \"Morning, sleepyhead.\" Bao slides you a bowl. \"Eat first. Questions after.\"\n\nTIP: The Look and Talk tabs let you search and ask questions on your own, without using up a turn. People here know things you don't, and one answer often opens the next question. What you learn goes in the Journal (in the menu).\n\nTIP: When you're ready to move on, tick a choice in Decide and press the button below to confirm. Choices with a dice number need a roll: your skills are added to it. With friends, the party votes and the majority wins.",
      talk: {
        npc: "Auntie Bao",
        topics: [
          { id: "shore", label: "Ask how anyone gets back to shore",
            success: { text: "\"Ferry left at dawn. Next one's in six days.\" She tips her ladle at the fisherman. \"Tam would have run you over, but Tam doesn't have a boat any more.\" A pause. \"Rafa, down in the old engine room, builds boats out of nothing. Go and see him.\"", journal: { kind: "clue", text: "The ferry's gone for six days. Tam lost his boat. Rafa, in the workshop below deck, builds boats." }, setFlag: "tam_story" } },
          { id: "tam", label: "Ask what happened to Tam's boat", requiresFlag: "tam_story",
            success: { text: "She lowers her voice. \"Reef crabs. The water went still and they came up and took it right out from under him. They never used to come this far out.\" She knocks the ladle on the pot. \"They chase anything that smells like dinner. Remember that if you cross.\"", journal: { kind: "clue", text: "Reef crabs rise when the water goes still, and they chase the smell of food. A fish thrown the right way could buy you a moment." }, edge: "animal_handling" } },
          { id: "why", label: "Ask why she lives all the way out here",
            check: { kind: "insight", dc: 12 },
            success: { text: "She keeps stirring, but her eyes go to the shore lights. \"Out here nobody sends me messages. Nobody watches. The sea doesn't want anything from me.\"", journal: { kind: "lore", text: "Auntie Bao left the shore to get away from screens and being watched." }, setFlag: "bao_open" },
            failure: { text: "\"Fresh air.\" She bangs the ladle on the pot. \"Eat your soup.\"" } },
          { id: "past", label: "Ask who was watching her", requiresFlag: "bao_open",
            check: { kind: "persuasion", dc: 13 },
            success: { text: "For a moment she looks much older. \"Everybody, back then.\" She pulls a chain from under her collar: a little white tag with the number scratched off. Then it's tucked away again and she's ladling soup. \"Another time.\"", journal: { kind: "lore", text: "Auntie Bao wears a white ID tag on a chain, its number scratched off. She won't say whose it was." } },
            failure: { text: "\"Nosy, aren't you?\" She smiles, and changes the subject to the weather." } },
          { id: "boat", label: "Ask about the Low Tide",
            success: { text: "She pats the curved white wall. \"She was built to sink ships. Now she feeds people. Better job.\" Something thumps on the ceiling. \"And the gulls have taken the stern again.\"", journal: { kind: "lore", text: "The Low Tide was a warship once. Auntie Bao turned it into a noodle bar." } } },
        ],
      },
      look: [
        { id: "hand", label: "Look at Tam's bandaged hand",
          check: { kind: "medicine", dc: 10 },
          success: { text: "The rag is soaked through and tied all wrong. Under it, a ragged half-moon cut: no hook did that. Something with a serrated claw closed on his hand and let go.", journal: { kind: "clue", text: "Tam's hand was cut by a claw, and his bandage is badly tied. He could use a medic." }, setFlag: "tam_hurt" },
          failure: { text: "A rag around a hand. He catches you looking and turns away." } },
        { id: "radio", label: "Listen to the old valve radio",
          check: { kind: "arcana", dc: 10 },
          success: { text: "You nudge the dial past the song. The fishing fleet's channel: nobody's going out tonight, the water's gone flat again, and Authority drones were seen flying low over the bay.", journal: { kind: "lore", text: "The fishing fleet talks on an old radio channel. Boats are staying in when the bay goes still, and Authority drones are flying low." } },
          failure: { text: "Static, then the same old song." } },
        { id: "calendar", label: "Something odd about the paper calendar", hidden: 12,
          success: { text: "Every ferry day this month is crossed out in pencil, except today's. She keeps track of the ferry, though she never rides it.", journal: { kind: "lore", text: "Auntie Bao marks every ferry on a paper calendar. She never takes one." } } },
      ],
      choices: [
        { id: "down", label: "Climb down to the workshop", tags: ["cautious", "curious"],
          success: { text: "You climb down the ladder into the hull, where the smell of solder and fish takes over.", goto: "workshop" } },
        { id: "ask", label: "Ask Auntie Bao to take you ashore herself", tags: ["kind", "bold"],
          check: { kind: "persuasion", dc: 10, who: "best" },
          success: { text: "\"Me? On land?\" She laughs, but tears a corner off the paper calendar and scribbles on it with a pencil stub. \"Rafa in the workshop owes me. Show him this.\"", goto: "workshop", effects: { setFlag: "note" } },
          failure: { text: "\"Me? On land? Ha!\" She points her ladle at the hatch to the workshop below.", goto: "workshop" } },
      ],
    },
    {
      id: "workshop",
      title: "Rafa's Workshop",
      music: "underground",
      art: "/art/workshop.png",
      lighting: "indoor, a tidy workshop inside a white submarine hull, night, a single warm work lamp, no sky",
      text:
        "Down in the old engine room, a Facer is fitting together a sleek white motor skiff under a single work lamp. He looks up and smiles, a beat too late, the way Facers do. \"You're the one who slept on the deck. I'm Rafa.\" The skiff's motor housing sits open and empty. Beside it, barrels and planks are stacked for something rougher. An old diving suit hangs in the corner.\n\nTIP: The game remembers what you did and learned. Some choices only appear because of it. If you're not sure what to do, ask someone.",
      choices: [
        { id: "note", label: "Show Rafa Auntie Bao's note", requiresFlag: "note", tags: ["kind"],
          success: { text: "He reads it and sighs. \"She never forgets.\" He digs his own spare power cell out of a drawer and wires the skiff up.", goto: "launch", effects: { setFlag: "skiff" } } },
        { id: "hunt", label: "Go back up and find a power cell", requiresFlag: "needs_cell", tags: ["bold", "curious"],
          success: { text: "\"Don't bring me the jukebox,\" Rafa calls after you. You climb back up to the bar.", goto: "counter" } },
        { id: "barter", label: "Talk Rafa into using his own spare", requiresFlag: "needs_cell", tags: ["sly", "greedy"],
          check: { kind: "persuasion", dc: 12, who: "best" },
          success: { text: "\"Fine. Bring me something nice from shore one day.\" He wires his own spare into the skiff.", goto: "launch", effects: { setFlag: "skiff" } },
          failure: { text: "\"That one's spoken for.\" You end up building a raft with him instead.", goto: "launch" } },
        { id: "raft", label: "Help Rafa build a raft", tags: ["kind", "bold"],
          check: { kind: "athletics", dc: 10, who: "all" },
          success: { text: "A few hours of lashing barrels and planks, and you have something that floats. Rafa hands you a paddle.", goto: "launch" },
          failure: { text: "A hammer meets a thumb. The raft gets built anyway, slightly lopsided.", goto: "launch", effects: { damage: "1d4", damageTo: "roller" } } },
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
          { id: "skiff", label: "Ask what the skiff still needs",
            success: { text: "He taps the empty housing. \"A power cell. The Authority bought up every spare in Lam Rua last month, and nobody knows why.\" He shrugs. \"But every boat carries one, and so does half the junk up in the bar. Find me a cell and she's yours to borrow.\"", journal: { kind: "clue", text: "Rafa's skiff needs a power cell. There should be one somewhere up in the bar." }, setFlag: "needs_cell" } },
          { id: "bao", label: "Ask how he knows Auntie Bao",
            success: { text: "\"She pulled me out of the water.\" He smiles that late smile. \"Didn't ask what I was. Most people ask.\"", journal: { kind: "lore", text: "Rafa is a Facer. Auntie Bao pulled him out of the sea and never asked questions." } } },
          { id: "parts", label: "Ask where all these parts come from",
            check: { kind: "insight", dc: 11 },
            success: { text: "He hesitates. \"The Authority drops things. Drones, mostly. They never come looking.\" He doesn't sound sure about that last part.", journal: { kind: "lore", text: "Rafa salvages parts from crashed Authority drones." }, setFlag: "drones" },
            failure: { text: "\"Here and there.\" He goes back to his motor." } },
          { id: "looking", label: "Ask what happens if someone comes looking", requiresFlag: "drones",
            check: { kind: "insight", dc: 13 },
            success: { text: "His hands stop. \"Then I'm not a mechanic any more. I'm a piece of property that walked off.\" He starts working again. \"So nobody comes looking. Right?\"", journal: { kind: "lore", text: "Rafa may not be a free Facer. If the Authority found him, they'd treat him as property." } },
            failure: { text: "\"They won't.\" He says it to the motor, not to you." } },
        ],
      },
    },
    {
      id: "counter",
      title: "Back Up Top",
      art: "/art/bar.png",
      lighting: "indoor, a tiny noodle counter inside a sleek white submarine hull, morning, warm lantern light, no sky",
      text:
        "The bar has filled up a little. A dock hand with forearms like mooring posts is losing at cards. A jukebox blinks in the corner. Auntie Bao's back-room door is open a crack, and Tam is still at the end of the counter, nursing his tea and his hand. A power cell is up here somewhere.\n\nTIP: The choice marked with your class is one only you can see.",
      choices: [
        { id: "tam", label: "Ask Tam for the cell from his boat", requiresFlag: "tam_cell", tags: ["kind"],
          success: { text: "Tam pulls a scuffed power cell out of his bag and pushes it across the counter. \"Don't sink it.\" Rafa wires it into the skiff.", goto: "launch", effects: { setFlag: "skiff" } } },
        { id: "around", label: "Ask around the bar for a spare cell", tags: ["bold", "kind"],
          check: { kind: "persuasion", dc: 13, who: "best" },
          success: { text: "A card player sells you one for a song, literally: you sing, the bar groans, and the cell is yours. Rafa wires it into the skiff.", goto: "launch", effects: { setFlag: "skiff" } },
          failure: { text: "Nobody's parting with one this week. Back down the ladder it is, and a raft with Rafa.", goto: "launch" } },
        { id: "giveup", label: "Forget the motor and build a raft", tags: ["cautious"],
          success: { text: "You and Rafa lash barrels and planks together. It floats, mostly. He hands you a paddle.", goto: "launch" } },
        { id: "fighter", label: "Arm-wrestle the dock hand for his cell", classOnly: "fighter", tags: ["bold"],
          check: { kind: "athletics", dc: 10, who: "best" },
          success: { text: "Your exo frame whines, his arm hits the table, and the bar cheers. He tosses you the power cell off his boat.", goto: "launch", effects: { setFlag: "skiff" } },
          failure: { text: "He wins, laughing, and rubs it in. Your shoulder aches while you build a raft with Rafa.", goto: "launch", effects: { damage: "1d4", damageTo: "roller" } } },
        { id: "rogue", label: "Lift the cell from the back room", classOnly: "rogue", tags: ["sly", "greedy"],
          check: { kind: "sleight_of_hand", dc: 10, who: "best" },
          success: { text: "Nobody sees a thing. You stroll to the hatch with the radio's spare cell under your jacket.", goto: "launch", effects: { setFlag: "skiff" } },
          failure: { text: "Auntie Bao catches your wrist without looking up from her pot. \"Thirty years I've run this place. You think I can't hear that door?\" It's a raft for you.", goto: "launch" } },
        { id: "cleric", label: "Patch up Tam's hand with nanites", classOnly: "cleric", tags: ["kind"],
          check: { kind: "medicine", dc: 10, who: "best" },
          success: { text: "A puff of nanites and the cut seals. Tam flexes his fingers, then digs the cell from his wrecked boat out of his bag.", goto: "launch", effects: { setFlag: "skiff" } },
          failure: { text: "He flinches away from the injector. \"Keep that thing off me.\" You build a raft instead.", goto: "launch" } },
        { id: "wizard", label: "Hack the jukebox and pull its cell", classOnly: "wizard", tags: ["curious", "sly"],
          check: { kind: "arcana", dc: 10, who: "best" },
          success: { text: "The jukebox dies mid-song and pops open: one power cell, perfectly good. Nobody liked that song anyway.", goto: "launch", effects: { setFlag: "skiff" } },
          failure: { text: "The jukebox shocks you and plays the same song even louder. You build a raft.", goto: "launch", effects: { damage: "1d4", damageTo: "roller" } } },
      ],
      talk: {
        npc: "Tam",
        topics: [
          { id: "night", label: "Ask about the night he lost his boat",
            check: { kind: "insight", dc: 11 },
            success: { text: "\"Flat as glass, the water. Then the whole boat lifted, like something big rolled over underneath. The crabs came after.\" He stares at his tea. \"When it goes still, hold on to something.\"", journal: { kind: "clue", text: "When the bay goes still, something big moves under it. Brace for a hit." }, edge: "save:dex" },
            failure: { text: "\"Don't want to talk about it.\"" } },
          { id: "fix", label: "Offer to clean up his hand properly", requiresFlag: "tam_hurt",
            check: { kind: "medicine", dc: 10 },
            success: { text: "You unwrap the rag, clean the cut and bind it right. Tam flexes his fingers and grunts. \"Fine. The cell off my boat's in my bag. Never thought I'd need it again.\"", journal: { kind: "clue", text: "Tam saved the power cell from his boat, and he'll give it to you." }, setFlag: "tam_cell" },
            failure: { text: "You make it worse before you make it better. He takes his hand back." } },
          { id: "salvage", label: "Ask if anything survived the wreck",
            check: { kind: "persuasion", dc: 12 },
            success: { text: "He looks you over for a long moment. \"The cell. Pulled it out before she went under.\" He pats his bag. \"You can have it, if you're crossing. Better than it rotting in here.\"", journal: { kind: "clue", text: "Tam saved the power cell from his boat, and he'll give it to you." }, setFlag: "tam_cell" },
            failure: { text: "\"Nothing for strangers.\" He turns back to his tea." } },
          { id: "ashore", label: "Ask what's changed ashore",
            success: { text: "\"Authority's buying everything that holds a charge. Cells, motors, old drones.\" He shrugs. \"Nobody says why. Nobody asks either.\"", journal: { kind: "lore", text: "The Authority has been buying up power cells and motors around Lam Rua, and nobody knows why." } } },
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
        "The shore lights grow bigger. Stilt houses, fishing boats, the smell of grilled fish. You're bruised, but almost there.\n\nTIP: Healing between fights matters. Items you find go in the Kit tab. Use them any time, even in a fight. Each use counts as one of your actions.",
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

// Dialogue script, ported from the design canvas (06 · Dialogue script).
// Keep IDs stable: reviewers comment on lines by ID.
export interface Line { id: string; who: string; text: string; when: string; tag: string }

export const SCRIPT: Line[] = [
 {
  "id": "PR-01",
  "who": "Narrator",
  "text": "11:00 pm, Christmas Eve. The Wishlist Portal hums. Somewhere, a goblin hates that hum.",
  "when": "Title crawl",
  "tag": "Story"
 },
 {
  "id": "PR-02",
  "who": "Santa",
  "text": "\"Your sleigh licence expires TODAY. Click here to renew.\" Well, better safe than sorry.",
  "when": "Cutscene",
  "tag": "Agency"
 },
 {
  "id": "PR-03",
  "who": "Baron Humbug",
  "text": "Hello, Nicholas. No more bells. No more carols. And absolutely no more push notifications.",
  "when": "Cutscene",
  "tag": "Story"
 },
 {
  "id": "PR-04",
  "who": "Ticket Tess",
  "text": "Pip! Santa is offline, the presents are scattered and the portal is crawling with bugs. You are on call.",
  "when": "Cutscene",
  "tag": "Agency"
 },
 {
  "id": "PR-05",
  "who": "Pip",
  "text": "I've been on the web team for three days.",
  "when": "Cutscene",
  "tag": "Story"
 },
 {
  "id": "PR-06",
  "who": "Ticket Tess",
  "text": "Congratulations. You're senior now.",
  "when": "Cutscene",
  "tag": "Agency"
 },
 {
  "id": "L1-MC-01",
  "who": "Mrs. Claus",
  "text": "Nick clicked a link again. I told him: if it says URGENT in capitals, it isn't urgent, it's a goblin.",
  "when": "Talk at start",
  "tag": "Agency"
 },
 {
  "id": "L1-MC-02",
  "who": "Mrs. Claus",
  "text": "Take the Candy Cane Hammer. Cracks peppermint bricks and the confidence of rude nutcrackers. Press X.",
  "when": "Talk at start",
  "tag": "Hint"
 },
 {
  "id": "L1-MC-03",
  "who": "Mrs. Claus",
  "text": "Find at least five presents and get down that chimney. And wear a scarf. I'm not asking.",
  "when": "Talk at start",
  "tag": "Christmas"
 },
 {
  "id": "L1-CO-01",
  "who": "Comet",
  "text": "Psst. Comet. Not THAT reindeer. The one with the nose gets all the songs.",
  "when": "Talk mid-level",
  "tag": "Christmas"
 },
 {
  "id": "L1-CO-02",
  "who": "Comet",
  "text": "Those bricks on the hill look crumbly. The floor near the start sounds hollow. I'm just a reindeer, I don't know things.",
  "when": "Talk mid-level",
  "tag": "Hint"
 },
 {
  "id": "L1-CO-03",
  "who": "Comet",
  "text": "I'm on strike until someone writes me a song. It doesn't have to rhyme. It has to chart.",
  "when": "Talk again",
  "tag": "Christmas"
 },
 {
  "id": "L1-GS-01",
  "who": "Ginger Snapp",
  "text": "Welcome to the Cookie Stand! Everything's fresh out of the oven. Including me. Mind the crumbs!",
  "when": "Open store",
  "tag": "Christmas"
 },
 {
  "id": "L1-GS-02",
  "who": "Ginger Snapp",
  "text": "The Bug Swatter! One swat and those bugs are history. Now with extra sprinkles.",
  "when": "Hover Bug Swatter",
  "tag": "Agency"
 },
 {
  "id": "L1-GS-03",
  "who": "Ginger Snapp",
  "text": "Scanner Goggles: see hidden paths, secret gifts, and exactly how many cookies are left in the jar.",
  "when": "Hover Scanner Goggles",
  "tag": "Agency"
 },
 {
  "id": "L1-GS-04",
  "who": "Ginger Snapp",
  "text": "Ooh, so close! A little more pixie dust and it's all yours. I'll keep it warm.",
  "when": "Buy without dust",
  "tag": "Christmas"
 },
 {
  "id": "L1-GS-05",
  "who": "Ginger Snapp",
  "text": "Sold! Pleasure doing business. Tell your friends. Tell your friends' gingerbread.",
  "when": "Purchase",
  "tag": "Christmas"
 },
 {
  "id": "L1-GS-06",
  "who": "Ginger Snapp",
  "text": "Off you go, hero! Bring back a good story. And maybe a gumdrop.",
  "when": "Leave store",
  "tag": "Christmas"
 },
 {
  "id": "L1-TT-01",
  "who": "Ticket Tess",
  "text": "New ticket! \"My wishlist page says 404 and my dog is sad.\" You have 60 seconds.",
  "when": "Ticket appears",
  "tag": "Agency"
 },
 {
  "id": "L1-TT-02",
  "who": "Ticket Tess",
  "text": "Ticket closed. The customer says thank you, the dog says woof. Five stars.",
  "when": "Ticket closed in SLA",
  "tag": "Agency"
 },
 {
  "id": "L1-TT-03",
  "who": "Ticket Tess",
  "text": "SLA breached. The customer has sent a strongly worded letter. In crayon.",
  "when": "Ticket expires",
  "tag": "Agency"
 },
 {
  "id": "L1-PIP-01",
  "who": "Pip",
  "text": "It split in two. Of course it did.",
  "when": "First bug split",
  "tag": "Agency"
 },
 {
  "id": "L1-QR-01",
  "who": "Queen Regression",
  "text": "You fixed one bug? Adorable. I have four hundred children.",
  "when": "Boss intro",
  "tag": "Agency"
 },
 {
  "id": "L1-QR-02",
  "who": "Pip",
  "text": "That's not how bugs are supposed to work.",
  "when": "Boss intro",
  "tag": "Story"
 },
 {
  "id": "L1-QR-03",
  "who": "Queen Regression",
  "text": "I'll be back... in the next release...",
  "when": "Boss defeated",
  "tag": "Agency"
 },
 {
  "id": "L1-QR-04",
  "who": "Queen Regression",
  "text": "My nest! Who swatted my nest? Fine. I'll do this the old-fashioned way.",
  "when": "Boss intro, nest wiped",
  "tag": "Agency"
 },
 {
  "id": "L1-QR-05",
  "who": "Queen Regression",
  "text": "Bricks? On a QUEEN? I'm raising a ticket about this.",
  "when": "Brick drop lands",
  "tag": "Agency"
 },
 {
  "id": "L1-OW-01",
  "who": "Snow Owl",
  "text": "Hoo goes there? An elf! I freeze the ice for this bridge, and I only trade it for answers.",
  "when": "Owl, first talk",
  "tag": "Christmas"
 },
 {
  "id": "L1-OW-02",
  "who": "Snow Owl",
  "text": "Three riddles, three planks of ice. Answer wrong and, well... it's snowing. Things fall.",
  "when": "Owl, first talk",
  "tag": "Hint"
 },
 {
  "id": "L1-OW-03",
  "who": "Snow Owl",
  "text": "Correct! One plank of ice for the clever elf.",
  "when": "Owl, right answer",
  "tag": "Christmas"
 },
 {
  "id": "L1-OW-04",
  "who": "Snow Owl",
  "text": "Hoo-hoo-hoo, no. Have a snowball, and five seconds to think about it.",
  "when": "Owl, wrong answer",
  "tag": "Agency"
 },
 {
  "id": "L1-OW-05",
  "who": "Snow Owl",
  "text": "Three for three! Your bridge is served. Mind the spikes, they're not riddles, they're just spikes.",
  "when": "Owl, solved",
  "tag": "Christmas"
 },
 {
  "id": "L1-OW-06",
  "who": "Snow Owl",
  "text": "The bridge is yours. I'm off duty. Owls need their beauty sleep too.",
  "when": "Owl, talk after solving",
  "tag": "Christmas"
 },
 {
  "id": "L1-OW-07",
  "who": "Snow Owl",
  "text": "Ooh, you're almost as wise as me. Almost.",
  "when": "Owl, right answer",
  "tag": "Christmas"
 },
 {
  "id": "L1-OW-08",
  "who": "Snow Owl",
  "text": "Back for more? Here's a fresh one. No peeking at the signs.",
  "when": "Owl, talk again",
  "tag": "Hint"
 },
 {
  "id": "L1-ST-01",
  "who": "Pip",
  "text": "A shard of a star! Mrs. Claus will want this back on the great tree.",
  "when": "First star shard",
  "tag": "Christmas"
 },
 {
  "id": "L1-ST-02",
  "who": "Pip",
  "text": "Can't top a tree with part of a star. I need all four shards.",
  "when": "Tree, shards missing",
  "tag": "Hint"
 },
 {
  "id": "L1-ST-03",
  "who": "Narrator",
  "text": "The star blazes on top of the great pine, and a ribbon of aurora reaches down to lift Pip into the sky.",
  "when": "Star assembled",
  "tag": "Christmas"
 },
 {
  "id": "L2-FW-01",
  "who": "Frostwhisker",
  "text": "A visitor! First in three hundred years. The bats don't count. They never call.",
  "when": "Talk at start",
  "tag": "Christmas"
 },
 {
  "id": "L2-FW-02",
  "who": "Frostwhisker",
  "text": "Take my Cocoa Torch. Press C. Melts ice, ruins snowmen's evenings.",
  "when": "Talk at start",
  "tag": "Hint"
 },
 {
  "id": "L2-FW-03",
  "who": "Frostwhisker",
  "text": "Update? My modules are version 7. They work perfectly. Mostly. On Tuesdays.",
  "when": "Talk again",
  "tag": "Agency"
 },
 {
  "id": "L2-FW-04",
  "who": "Frostwhisker",
  "text": "The Update Wrench. Three seconds per module, and you'll feel strangely calm about it.",
  "when": "Hover Update Wrench",
  "tag": "Agency"
 },
 {
  "id": "L2-PE-01",
  "who": "Percival",
  "text": "I'm a penguin at the NORTH Pole. Do you know how embarrassing that is?",
  "when": "Talk mid-level",
  "tag": "Christmas"
 },
 {
  "id": "L2-PE-02",
  "who": "Percival",
  "text": "Took a wrong turn at the equator. Then another. My GPS needs a security patch.",
  "when": "Talk mid-level",
  "tag": "Agency"
 },
 {
  "id": "L2-PE-03",
  "who": "Percival",
  "text": "The Yeti at the end hates warm floors. There's a heater down by the river. Just saying.",
  "when": "Talk again",
  "tag": "Hint"
 },
 {
  "id": "L2-PH-01",
  "who": "Deprecated Phantom",
  "text": "Still works on my machine...",
  "when": "Phantom appears",
  "tag": "Agency"
 },
 {
  "id": "L2-TT-01",
  "who": "Ticket Tess",
  "text": "Ticket! \"Package update failed, now my sleigh plays Jingle Bells backwards.\" 45 seconds!",
  "when": "Ticket appears",
  "tag": "Agency"
 },
 {
  "id": "L2-TT-02",
  "who": "Ticket Tess",
  "text": "Another one: \"The cache is cached.\" I don't know what that means either. Go!",
  "when": "Ticket appears",
  "tag": "Agency"
 },
 {
  "id": "L2-YE-01",
  "who": "Grump Yeti",
  "text": "RRRAAAHH. That means 'please wipe your feet.'",
  "when": "Boss intro",
  "tag": "Christmas"
 },
 {
  "id": "L2-YE-02",
  "who": "Pip",
  "text": "She isn't great at stopping. Relatable.",
  "when": "Yeti hits a wall",
  "tag": "Story"
 },
 {
  "id": "L2-YE-03",
  "who": "Grump Yeti",
  "text": "...Is the floor warm now? ...That is nice, actually.",
  "when": "Boss defeated",
  "tag": "Christmas"
 },
 { "id": "L2-YE-04", "who": "Pip", "text": "She's shaking the roof! Icicles incoming. Look up, then run.", "when": "Yeti roars at 3 HP", "tag": "Hint" },
 { "id": "L2-YE-05", "who": "Pip", "text": "Chandelier delivery! Signed for by one very grumpy yeti.", "when": "Icicle chandelier hits the Yeti", "tag": "Story" },
 { "id": "L2-YE-06", "who": "Pip", "text": "The cocoa just fizzles on her frosty fur. Make her dizzy first.", "when": "Cocoa hits the Yeti while she isn't stunned", "tag": "Hint" },
 { "id": "L2-HT-01", "who": "Pip", "text": "Arena heater: OFF since 2011, still on module v7. Update it and that floor stops being an ice rink.", "when": "Inspect the heater gauge", "tag": "Hint" },
 { "id": "L2-HT-02", "who": "Pip", "text": "Heater's humming! The arena floor is thawing. Wet fur plus hot cocoa... sorry, Yeti.", "when": "Heater module updated", "tag": "Story" },
 { "id": "L2-MO-01", "who": "Pip", "text": "Version 7. Ancient. I'd need the Update Wrench for this, and three seconds of quiet.", "when": "Use an old module without the wrench", "tag": "Hint" },
 { "id": "L2-MO-02", "who": "Pip", "text": "Every module on v11. Frostwhisker will be furious. And secretly delighted.", "when": "All modules updated", "tag": "Agency" },
 { "id": "L2-TM-01", "who": "Pip", "text": "Pump Station 3. Last login: 2011. The password is on a sticky note. It says 'password'.", "when": "Open the Flooded Vault terminal", "tag": "Agency" },
 { "id": "L2-TM-02", "who": "Pip", "text": "Drained! Somewhere, a very cold fish is filing a complaint.", "when": "Flooded Vault solved", "tag": "Story" },
 { "id": "L2-DS-01", "who": "Frostwhisker", "text": "Kids these days and their version numbers. Walk into a crate to push it onto the dashed outline: v1 first, then v2, v3, v4. Stuck one? Stand next to it and press E to pull. You can count, can't you?", "when": "Use the Dependency Stack station", "tag": "Hint" },
 { "id": "L2-DS-02", "who": "Pip", "text": "Stairs! Built on solid dependencies. For once.", "when": "Dependency Stack solved", "tag": "Agency" },
 { "id": "L2-SF-01", "who": "Pip", "text": "An abandoned server farm, still blinking after all these years. Respect.", "when": "Open the server farm terminal", "tag": "Agency" },
 { "id": "L2-SF-02", "who": "Ticket Tess", "text": "The racks just went green! I'm closing tickets I didn't even know we had. You're a hero, Pip!", "when": "Server farm patched", "tag": "Agency" },
 {
  "id": "L3-DA-01",
  "who": "Dasher",
  "text": "They tied me to a candelabra. If you tell Prancer, I'll deny everything.",
  "when": "Talk at start",
  "tag": "Christmas"
 },
 {
  "id": "L3-DA-02",
  "who": "Dasher",
  "text": "Grab the Jingle Boots. Jump again in mid-air. Very aerodynamic. Very loud.",
  "when": "Talk at start",
  "tag": "Hint"
 },
 {
  "id": "L3-DA-03",
  "who": "Dasher",
  "text": "The Baron's been rehearsing his evil laugh all night. It's a work in progress.",
  "when": "Talk again",
  "tag": "Story"
 },
 {
  "id": "L3-PH-01",
  "who": "Phishing Elf",
  "text": "Free cookies! Just enter your name, your password and your mother's maiden name.",
  "when": "Talk to a Phishing Elf",
  "tag": "Agency"
 },
 {
  "id": "L3-PH-02",
  "who": "Phishing Elf",
  "text": "Drat! A two-factor elf!",
  "when": "Unmasked by goggles",
  "tag": "Agency"
 },
 {
  "id": "L3-PE-01",
  "who": "Percival",
  "text": "Surprise! I followed you. Still lost, but now indoors.",
  "when": "Open store",
  "tag": "Christmas"
 },
 {
  "id": "L3-PE-02",
  "who": "Percival",
  "text": "The Security Pass gets you through firewalls. Use it responsibly. Or at least quickly.",
  "when": "Hover Security Pass",
  "tag": "Agency"
 },
 {
  "id": "L3-TT-01",
  "who": "Ticket Tess",
  "text": "Urgent: \"Someone keeps pressing Reply All on the Naughty List.\" 30 seconds!",
  "when": "Ticket appears",
  "tag": "Agency"
 },
 {
  "id": "L3-TT-02",
  "who": "Ticket Tess",
  "text": "P1 ticket opened: \"Santa missing.\" Priority: yes.",
  "when": "Arena entered",
  "tag": "Agency"
 },
 {
  "id": "L3-BH-01",
  "who": "Baron Humbug",
  "text": "Well, well. A pointy-eared pest. Have you come to update me?",
  "when": "Boss intro",
  "tag": "Agency"
 },
 {
  "id": "L3-BH-02",
  "who": "Baron Humbug",
  "text": "Christmas is LOUD, little elf. The bells. The carols. The pinging.",
  "when": "Boss intro",
  "tag": "Story"
 },
 {
  "id": "L3-BH-03",
  "who": "Pip",
  "text": "You know you can just mute notifications, right?",
  "when": "Boss intro",
  "tag": "Agency"
 },
 {
  "id": "L3-BH-04",
  "who": "Baron Humbug",
  "text": "...SILENCE!",
  "when": "Boss intro",
  "tag": "Story"
 },
 {
  "id": "L3-BH-05",
  "who": "Baron Humbug",
  "text": "Let's see how you handle a ticket flood!",
  "when": "Phase 2",
  "tag": "Agency"
 },
 {
  "id": "L3-BH-06",
  "who": "Baron Humbug",
  "text": "Not the BELLS!",
  "when": "Bell trap rung",
  "tag": "Christmas"
 },
 {
  "id": "L3-BH-07",
  "who": "Baron Humbug",
  "text": "Fine. FINE. Take him. He snores, by the way.",
  "when": "Boss defeated",
  "tag": "Story"
 },
 {
  "id": "L3-BH-08",
  "who": "Baron Humbug",
  "text": "Enough! MUTE FIELD: ON. Not one jingle out of you, elf.",
  "when": "Phase 3",
  "tag": "Agency"
 },
 {
  "id": "L3-BH-09",
  "who": "Pip",
  "text": "Wow. Even my boots are on silent. That's honestly impressive.",
  "when": "Phase 3",
  "tag": "Agency"
 },
 {
  "id": "L3-FU-01",
  "who": "Pip",
  "text": "A fuse! Still warm. The winch by the moat has three empty slots, so... two more to find.",
  "when": "First fuse picked up",
  "tag": "Hint"
 },
 {
  "id": "L3-WN-01",
  "who": "Pip",
  "text": "Three fuse slots, all empty. This winch is deader than the Baron's party calendar.",
  "when": "Winch used without all fuses",
  "tag": "Hint"
 },
 {
  "id": "L3-WN-02",
  "who": "Ticket Tess",
  "text": "Bridge is down! Ground route to the arena is open. Lovely wiring, Pip. Very tidy. Almost suspiciously tidy.",
  "when": "Drawbridge lowered",
  "tag": "Agency"
 },
 {
  "id": "L3-CL-01",
  "who": "Pip",
  "text": "A keypad made of bells. In a castle that bans bells. Somebody here has a secret hobby.",
  "when": "First look at the Carol Lock",
  "tag": "Christmas"
 },
 {
  "id": "L3-CL-02",
  "who": "Pip",
  "text": "The tune must be the code. The music box in the great hall might know it.",
  "when": "Carol Lock before hearing the music box",
  "tag": "Hint"
 },
 {
  "id": "L3-CL-03",
  "who": "Baron Humbug",
  "text": "Who is playing CAROLS in my vault? That lock was IRONIC!",
  "when": "Carol Lock opened",
  "tag": "Christmas"
 },
 {
  "id": "L3-CL-04",
  "who": "Narrator",
  "text": "The music box plinks out a little carol. Somewhere upstairs, a door hinge hums along.",
  "when": "Music box played the first time",
  "tag": "Christmas"
 },
 {
  "id": "L3-FW-01",
  "who": "Pip",
  "text": "A firewall. A Security Pass would get me through. Percival sells one. Of course he does.",
  "when": "Firewall used without the pass",
  "tag": "Hint"
 },
 {
  "id": "L3-GN-01",
  "who": "Pip",
  "text": "Firewall generator: off. Sorry, Baron. Scheduled maintenance.",
  "when": "Generator switched off",
  "tag": "Agency"
 },
 {
  "id": "L3-GN-02",
  "who": "Pip",
  "text": "The generator panel wants a Security Pass. It's being very firm about it.",
  "when": "Generator used without the pass",
  "tag": "Hint"
 },
 {
  "id": "L3-BT-01",
  "who": "Pip",
  "text": "The Baron hates bells. I'll save this one for when he's watching.",
  "when": "Bell tower hit before the fight",
  "tag": "Hint"
 },
 {
  "id": "FN-01",
  "who": "Santa",
  "text": "Ho ho— ow, my back. Pip! Splendid work.",
  "when": "Cage opened",
  "tag": "Christmas"
 },
 {
  "id": "FN-02",
  "who": "Santa",
  "text": "Humbug, you've been on the Naughty List since 1843. But here. These are for you. Earmuffs.",
  "when": "Cutscene",
  "tag": "Christmas"
 },
 {
  "id": "FN-03",
  "who": "Baron Humbug",
  "text": "...They're... very soft.",
  "when": "Cutscene",
  "tag": "Story"
 },
 {
  "id": "FN-04",
  "who": "Ticket Tess",
  "text": "P1 closed. Time to resolution: one Christmas Eve. New record.",
  "when": "Cutscene",
  "tag": "Agency"
 },
 {
  "id": "FN-05",
  "who": "Santa",
  "text": "Now, let's deliver these presents. Pip, you're riding up front. And nobody click anything.",
  "when": "Credits",
  "tag": "Story"
 },
 {
  "id": "L1-GS-07",
  "who": "Ginger Snapp",
  "text": "Gingerbread Heart. Baked with love, so it counts as an extra heart. That's just science.",
  "when": "Hover Gingerbread Heart",
  "tag": "Christmas"
 },
 {
  "id": "L1-GS-08",
  "who": "Ginger Snapp",
  "text": "Tinsel Grapple! Press V near a bauble hook and whee. Sky routes, no ladder required.",
  "when": "Hover Tinsel Grapple",
  "tag": "Hint"
 },
 {
  "id": "L1-GS-09",
  "who": "Ginger Snapp",
  "text": "A Snow Globe. Give it a shake and everything freezes for five seconds. Ticket clocks too. Shh, don't tell Tess.",
  "when": "Hover Snow Globe",
  "tag": "Agency"
 },
 {
  "id": "L1-GS-10",
  "who": "Ginger Snapp",
  "text": "All gone! That one's back next Christmas. I'd hold my breath, but I'm a biscuit.",
  "when": "Hover sold-out slot",
  "tag": "Christmas"
 },
 {
  "id": "L1-GS-11",
  "who": "Ginger Snapp",
  "text": "Your pockets are full, sweetie. Use one up and come back for a refill.",
  "when": "Buy at full stack",
  "tag": "Christmas"
 },
 {
  "id": "L2-FS-01",
  "who": "Frostwhisker",
  "text": "Ah, a customer. Mind the icicles, they bite. The prices don't. Much.",
  "when": "Open store",
  "tag": "Christmas"
 },
 {
  "id": "L2-FS-02",
  "who": "Frostwhisker",
  "text": "Hotfix Shield. Takes one hit for you, no questions asked. Carry up to three, like any sensible hermit.",
  "when": "Hover Hotfix Shield",
  "tag": "Agency"
 },
 {
  "id": "L2-FS-03",
  "who": "Frostwhisker",
  "text": "Another Gingerbread Heart. Ginger sends them down by post. They arrive a little frosty.",
  "when": "Hover Gingerbread Heart",
  "tag": "Christmas"
 },
 {
  "id": "L2-FS-04",
  "who": "Frostwhisker",
  "text": "Sled Board. Down and jump on the ice, then hold on to your hat. And your ears.",
  "when": "Hover Sled Board",
  "tag": "Hint"
 },
 {
  "id": "L2-FS-05",
  "who": "Frostwhisker",
  "text": "Snow Globes. In a cave this cold, honestly, everything is already a bit frozen.",
  "when": "Hover Snow Globe",
  "tag": "Christmas"
 },
 {
  "id": "L2-FS-06",
  "who": "Frostwhisker",
  "text": "Not quite enough dust, young one. Patience. I've waited forty winters for a customer.",
  "when": "Buy without dust",
  "tag": "Christmas"
 },
 {
  "id": "L2-FS-07",
  "who": "Frostwhisker",
  "text": "Sold. Wear it well. And write, now and then. Nobody writes.",
  "when": "Purchase",
  "tag": "Christmas"
 },
 {
  "id": "L2-FS-08",
  "who": "Frostwhisker",
  "text": "Off you go. Keep your whiskers warm.",
  "when": "Leave store",
  "tag": "Christmas"
 },
 {
  "id": "L2-FS-09",
  "who": "Frostwhisker",
  "text": "That shelf is empty until next Christmas. I dust it anyway.",
  "when": "Hover sold-out slot",
  "tag": "Christmas"
 },
 {
  "id": "L2-FS-10",
  "who": "Frostwhisker",
  "text": "You can't carry any more of those. Use one, then we'll talk.",
  "when": "Buy at full stack",
  "tag": "Christmas"
 },
 {
  "id": "L3-PS-01",
  "who": "Percival",
  "text": "Peppermint Bombs. Three per pack. Throw them at cracked walls, not at penguins.",
  "when": "Hover Peppermint Bomb",
  "tag": "Hint"
 },
 {
  "id": "L3-PS-02",
  "who": "Percival",
  "text": "Snow Globe. I bought six to find my way home. Turns out they're not maps.",
  "when": "Hover Snow Globe",
  "tag": "Christmas"
 },
 {
  "id": "L3-PS-03",
  "who": "Percival",
  "text": "Hotfix Shield. Patched, tested, and only slightly dented. Like me.",
  "when": "Hover Hotfix Shield",
  "tag": "Agency"
 },
 {
  "id": "L3-PS-04",
  "who": "Percival",
  "text": "Scanner Goggles. Spots Phishing Elves a mile off. I could have used these at the equator.",
  "when": "Hover Scanner Goggles",
  "tag": "Agency"
 },
 {
  "id": "L3-PS-05",
  "who": "Percival",
  "text": "Short on dust? Me too. Short on directions, mostly.",
  "when": "Buy without dust",
  "tag": "Christmas"
 },
 {
  "id": "L3-PS-06",
  "who": "Percival",
  "text": "Sold! No refunds, no receipts, no idea where I am.",
  "when": "Purchase",
  "tag": "Christmas"
 },
 {
  "id": "L3-PS-07",
  "who": "Percival",
  "text": "Good luck in there. If you see the way out, wave.",
  "when": "Leave store",
  "tag": "Christmas"
 },
 {
  "id": "L3-PS-08",
  "who": "Percival",
  "text": "Sold out until next Christmas. Assuming I find Christmas.",
  "when": "Hover sold-out slot",
  "tag": "Christmas"
 },
 {
  "id": "L3-PS-09",
  "who": "Percival",
  "text": "Your pockets are full. Mine too. Mostly sand from the equator.",
  "when": "Buy at full stack",
  "tag": "Christmas"
 }
];

const byId = new Map(SCRIPT.map(l => [l.id, l]));
export function line(id: string): Line { return byId.get(id) || { id, who: '???', text: id, when: '', tag: '' }; }
export function lines(prefix: string): Line[] { return SCRIPT.filter(l => l.id.startsWith(prefix)); }

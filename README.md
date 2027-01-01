# The Fallen — Island Explorer Upgrade

A mobile-friendly browser survival and island-building game prototype.

## Files
- `index.html` — game page and interface
- `style.css` — layout and mobile controls
- `game.js` — island world, movement, resource gathering, timed work, shops, purchases, and local saves

## New exploration features
- Fixed, separate islands connected by bridges — no random tile expansion.
- Starter Island: wood, crops, fishing, and the starter trader.
- Quarry Island: stone and its own shop (30 coins).
- Wildlife Island: animals, hides, meat, and its own shop (45 coins).
- Crystal Island: rare crystals and a crystal trader (75 coins).
- Swamp Island: herbs and its own trader (90 coins).
- Desert Island: sand/desert materials and ancient ruins (110 coins).
- Each island has a distinct terrain palette and resource gathering takes time.
- Trees disappear when chopped and regrow at a random free spot on the starter island.
- Progress is saved in browser local storage on the current device/browser.

## Controls
- Mobile: on-screen joystick appears on touch devices.
- Desktop: WASD or arrow keys.
- Walk near an object to see its relevant contextual action.
- Use + / − to zoom and ? for help.

## Run
Open `index.html` in a browser. For GitHub Pages, upload all four files to the repository root and enable Pages in repository Settings.

## Important
This is an evolving prototype, not a finished commercial release. JavaScript syntax has been checked, but a full live browser/phone playtest is still needed. Browser local storage is device/browser-specific; clearing site data may erase the save.


## Living world upgrade
- Deer and rabbits wander around their home area and move away when the king approaches.
- Seabirds glide over the ocean and occasional bird migrations cross the sky.
- A short day/night cycle adds a night tint and stars.
- Weather changes between clear, breezy, rain, and sea mist.
- Environmental events include bird migration, fish-school sightings, firefly blooms, and shooting stars.
- Weather and events are temporary visual systems; existing resource, island, and save data remain unchanged.


## Exploration and wildlife upgrade
- Wildlife includes deer and rabbits, with swamp frogs and desert foxes on their home islands.
- A shipwreck on Starter Island can be searched once for coins, wood, and fish.
- Wildlife Island has a searchable bird nest that rewards feathers and coins.
- Swamp Island has glowing mushrooms that reward herbs and coins.
- World events provide rewards: bird migrations yield feathers, fish schools improve catches, firefly blooms can reveal swamp herbs, and shooting-star events grant a small coin reward.
- Discovery flags and new resource counters are saved in browser local storage.

## New frontier: Volcano, Frost, Pirate Cove, and Hidden Citadel
- Added four fixed-location islands with a progression chain and coin costs: Volcano Island, Frost Island, Pirate Cove, and the Hidden Citadel.
- Added amber, ice, and pearls as collectible resources, plus island-specific shops and a Citadel treasure/guardian challenge.
- Added a world map panel for traveling between islands already unlocked, a quest checklist, and a crafting panel.
- Craftable progression: explorer boat, reinforced axe (extra wood per tree), and royal armor.
- New island ownership, resources, equipment, boat, quest flags, and discoveries are stored with the existing local save.
- Existing island coordinates and the current `theFallenSaveV1` save key are retained for compatibility.

## Small sea obstacles
- Added decorative rocky and grassy mini-islets along the sea routes between major islands.
- Mini-islets are non-walkable scenery, so they create a more natural archipelago without breaking bridges, island ownership, or existing saves.


## Graphics polish pass (January 2027)
- Reworked island tiles with layered ground colors, small grass strokes, pebbles, flower heads, and raised-edge shadows.
- Rebuilt tree rendering with bark, roots, layered leaf clusters, highlights, and tiny blossoms.
- Added more character detail to the king: face highlights, hair shape, shorts stitching, royal belt jewel, crown gem, and armor highlights.
- Replaced the simple seller box with a striped market stall and colorful goods.
- Refined the HUD, panels, action buttons, and touch joystick with a warmer fantasy-adventure visual theme.

These are code-drawn graphics so the game remains lightweight and works without downloading external assets. JavaScript syntax check passed; full in-browser gameplay testing is still required.


## Integrated hand-painted art atlas
- All 40 local sprites are packed into the single `assets.png` atlas in the repository root.
- `game.js` draws the atlas regions for terrain, trees, resources, buildings, wildlife, and the king.
- Upload `assets.png` alongside `index.html`, `style.css`, `game.js`, and `README.md`; do not put it in a subfolder.

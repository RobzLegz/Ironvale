# Ironvale

A single-player, real-time medieval strategy game for desktop browsers. Lead the Vale Kingdom or the Ashen Clans. All graphics, music, effects and simulation code run locally.

## Play

Open **dist/Ironvale.html** in a current desktop browser. The file includes all artwork and code. For static hosting, serve **dist/** with **index.html** as the entry point. Keep the accompanying **src/** and **assets/** directories and **game.css** together. No account, API keys, database or online service are needed.

Choose **Campaigns** to play 33 missions across ten stories. Each opening chapter is available immediately. Win a mission to unlock the next chapter in that story. Earlier saves and unlocks carry over. **Continue** resumes the newest playable manual save or autosave. Use **Load Game** to pick another slot.

The campaign menu remembers the last story you played. With a campaign button focused, use ↑ and ↓ to browse, → to jump to its latest unlocked chapter and ← to return to the campaign list. On narrow screens, choose a story from the dropdown. Select a chapter to preview the terrain and objectives before starting. The white square marks your hall.

| Campaign | Command | Missions |
| --- | --- | --- |
| War for Ironvale | Both factions | Establish a settlement, defend your hall through winter and conquer two rival settlements. |
| The Salt Road | Vale Kingdom | Harvest oil, field a fleet, bombard island towers and break a blockade. |
| The Red Banner | Ashen Clans | Rebuild two outposts, escort a Hexbinder across the pass and raze the enemy halls. |
| The Hollow Crown | Vale Kingdom | Scout stone rings, defend an Astral Spire and attack three fortified Spirit Totems. |
| The Iron Pact | Ashen Clans | Repair the mountain Forges, muster an armored force and bring down two Workshops. |
| The River Wardens | Vale Kingdom | Rescue two barges, hold both fords for a full minute and sink the admirals’ flagships. |
| Wings of Ash | Ashen Clans | Raise a brood of Fire Wyrms, light three watch fires and destroy the rival Aeries. |
| The Green March | Vale Kingdom | Supply two mills, cut through a pine barrier, station Longbows and reclaim the island. |
| The Black Tide | Ashen Clans | Tap the tar springs, race a convoy, open a canal and protect your flagship. |
| The Bell Road | Vale Kingdom | Hunt siege crews, ransom a Runekeeper, withstand three waves and retake Highgate. |

On the battlefield and minimap, gold outlines mark destinations, enemy targets and trees you need to cut. Blue outlines mark the original unit or building you must protect. A replacement cannot save the mission. Check the bottom strip or open **Menu** to see your progress.

**Custom Game** supports one to seven computer players, 48 to 128 tiles per side, four seasonal landscapes, a numeric map seed, four difficulties, adjustable resources, game speed and optional fog. The seed reproduces the world with the same match options. All computer rivals compete with one another.

Choose **Baby** in Custom Game, the Scenario Editor or a campaign briefing for a slow start. Computer rivals bring home one-fifth of a normal load and build, train and research at one-fifth speed. They defend their bases but wait at least 15 game minutes before sending a raid, or five minutes in Winterwatch, Seven Minutes of Snow, Three Peals and six-minute survival scenarios. Baby also doubles the convoy deadline in Race for the Sound to ten minutes. Your own economy and units run at their usual speed.

With **Fog of war** on, each player uncovers the map independently. Once you explore an area, it stays fully visible on the battlefield and minimap. You can see enemy movements, new buildings and changes to resources there even after your scouts leave.

On **Easy**, rivals carry half loads and build, train and research at half speed. They defend their bases and wait five game minutes before scouting or raiding. After that, they wait at least three minutes between raids.

On **Normal**, rivals carry two-thirds of a full load and build, train and research at two-thirds of your speed. They defend their bases and wait three game minutes before scouting or raiding, with at least two minutes between raids.

## Your first settlement

1. Click a worker with a hatchet. Right-click anywhere on the gold mine west of the hall. Select a second worker and right-click a tree, including its canopy. If a tree is blocked or requires a long detour, the worker tries the near edge of the same grove. Workers carry gold into the hall and lumber into the nearest hall or sawmill. Your stock increases once the worker is inside. They walk back out and keep gathering until stopped or out of accessible resources.
2. Select the third worker and press **B**. Hover over a building to see its cost or requirements, choose a farm, and left-click a green footprint. Right-click an unfinished site with a worker to finish construction. Repairs consume lumber.
3. Select your hall and train more workers. A hall supports 12 food and each farm adds eight. Food is reserved when training begins. Right-click the ground with a production building selected to set a rally point. Cancel removes the last item in its queue and refunds the cost.
4. Build a barracks and a sawmill. Train infantry and archers. Upgrade the hall, build a smithy, and unlock mounted troops, guards and siege engines. Weapons, armor and other research benefit eligible troops already in the field.
5. Scout the central lake. Place the shipyard across its shore. Train a tanker, choose its oil rig command and target a visible dark slick. It will build the rig and carry oil home. A refinery increases each load. A foundry enables warships.
6. Build a workshop and upgrade to tier three. Build a spire for magic research, a sanctuary or hex lodge for casters, and an aerie or wyrm nest for flying units. Casters need mana and share an eight-second cooldown between their two spells.
7. Destroy every rival building to win a skirmish. Keep at least one building standing. Campaign and editor objectives can change the victory condition.

### Field commands

| Input | Effect |
| --- | --- |
| Left-click or drag | Select a unit, building or group of up to nine |
| Shift + select | Add troops to the current group |
| Double-click | Select visible friendly units of the same type |
| Right-click | Context order, rally point or cancel targeting |
| Ctrl or Command + digit | Assign a control group |
| Digit | Recall a group, press again to center |
| Space + left drag or middle-button drag | Grab and move the battlefield without changing your selection or pending command |
| Arrow keys or battlefield edges | Pan, hold Shift for faster movement |
| Minimap | Click or drag to center, right-click to give an order |
| Shift + left drag or middle drag on the minimap | Peek at another area, then release to return to the gold outline |
| Mouse wheel | Zoom at the pointer |
| + / − | Zoom at the center of the view |
| Tap Space | Locate an alarm from the last 12 game seconds, otherwise center on the selection or base |
| Home | Return to base without changing selection |
| Period | Find next idle worker |
| M / S / H / P | Move, stop, hold, patrol |
| A / F | Attack, attack-move |
| G / R / B | Gather, repair, build |
| Tab in build menu | Switch building pages |
| D / V with caster | Friendly enchantment, offensive area spell |
| Esc | Cancel command, open game menu or go back |

For two-finger scrolling, set **Settings → Wheel / trackpad → Pan**. Use Ctrl + scroll to zoom in this mode. Panning, zooming and minimap previews also work in the scenario editor.

The command grid shows additional shortcuts. The bottom strip displays costs, requirements, alerts and remaining resources. Select a single portrait to split a soldier from a group. The Kingdom can protect allies with a ward and slow enemies with frost. The Clans grant attack power and inflict lingering fire.

## Editor and persistence

The scenario editor starts from a generated map. Choose the owning player and a tool, then paint terrain and deposits, place structures and units, or move a starting hall. Right-click to erase. A start position defines the hall and initial camera. Units are placed independently. Leave room for movement, construction and resources. A playable scenario needs one starting hall per side. Choose conquest, winter survival or a supply objective. **Save Map** keeps one editable scenario. **Play Map** plays a copy. Save before testing if you want to reopen the original.

The game menu provides five manual slots, a rotating autosave of the current match every simulated minute, JSON export and import, and deletion. Saving to an occupied slot replaces it. Settings, scenario and campaign unlocks are local to your browser. Save files include the match, its campaign mission, unlocked missions, volume and zoom preferences, AI decisions, fog and generator state. A loaded game resumes immediately. Export JSON for backups, large maps, or transfer across browsers. File URL storage varies by browser. A stable static host origin is recommended for reliable persistence.

## Development

Use Node 22 or newer. No npm dependencies are needed.

```sh
npm test
npm run build
npm start
```

The last command uses Python 3 to serve the workspace at http://localhost:8080/. For distribution, copy dist/ or just the standalone HTML. Running the tests rebuilds both editions.

| Module | Responsibility |
| --- | --- |
| data.js | Factions, unit and structure registry, costs, research and missions |
| world.js, frontiers.js | Seeded terrain, authored mission features, entity creation and per-player exploration |
| grid.js | Cached spatial indices, movement layers, collision tests and eight-neighbor A* |
| economy.js | Work orders, construction, training, payments, supply and research queues |
| combat.js | Acquiring targets, damage rolls, armor, projectiles and timed magic |
| ai.js | Economic priorities, expansion, scouting and attack decisions |
| sim.js, objectives.js | Fixed 12 Hz simulation, victory conditions, objective markers and progress |
| menuArt.js | Campaign scenes, portraits and terrain previews |
| art.js, render.js, lettering.js | Sprite atlases, tile generation, animation, viewport culling, HUD glyphs and minimap |
| camera.js | Pointer coordinates, panning, minimap navigation and zoom |
| input.js, main.js | Gestures, orders, selection, menus, editor and animation frame accumulator |
| audio.js | Original Web Audio score, synthesized unit calls and effects |
| storage.js | Versioned JSON, validation, save slots and local storage |
| build.js | Static file copy and standalone module packaging |

All local art and the generation prompts are recorded in [assets/ART.md](assets/ART.md). Procedural tiles, bitmap glyphs, animation, audio and UI trim live in the source files. Simulation randomness uses the saved seed state. Rendering runs independently through requestAnimationFrame and interpolates movement between ticks. The derived spatial index and image caches rebuild on demand.

The portable packager expects named imports, exported functions and individual exported constants. If adding a new sprite sheet, include it in both the art loader and build list. Run the portable startup test after changing imports.

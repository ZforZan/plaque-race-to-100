# Plaque: Race to 100

![Title screen: a yellow plaque on the wall of an artery, with red blood cells drifting past](docs/cover.jpg)

A first-person WebGL game that takes place inside an artery of the heart.

Zandrew is 99 years old. At midnight he turns 100. Tonight, Devil cells are trying to tear open a plaque in his heart artery and block it. You are an Angel cell, and you have to keep his blood flowing until 11:59 PM.

**[Play it in your browser](https://zforzan.github.io/plaque-race-to-100/)**

| | |
| :- | :- |
| **Made for** | Lab 3: Game Using WebGL (individual) |
| **Type** | 3D first-person action, single player |
| **Graphics** | WebGL2, with [Three.js](https://threejs.org) r188 |
| **Runs on** | A desktop or laptop browser, with a mouse and a keyboard |
| **Length** | About 10 minutes per game |

## Contents

1. [How to run it](#how-to-run-it)
2. [Controls](#controls)
3. [Story](#story)
4. [How the game works](#how-the-game-works)
5. [Skills](#skills)
6. [Devil cells](#devil-cells)
7. [Difficulty](#difficulty)
8. [What is real and what is not](#what-is-real-and-what-is-not)
9. [How it was built](#how-it-was-built)
10. [Project files](#project-files)
11. [Changing the game](#changing-the-game)
12. [Testing](#testing)
13. [Problems and fixes](#problems-and-fixes)
14. [Credits and licenses](#credits-and-licenses)

## How to run it

**Online:** open [zforzan.github.io/plaque-race-to-100](https://zforzan.github.io/plaque-race-to-100/). GitHub Pages serves it straight from this repository.

**On your own computer:** there is nothing to install and nothing to build.

1. On this page, press **Code**, then **Download ZIP**, and unzip it.
2. Open `index.html` in Chrome or Edge.

**To check the game quickly**

- Open the [short version](https://zforzan.github.io/plaque-race-to-100/?quick). Each phase lasts about 45 seconds instead of 3 and 5 minutes. On your own computer, add `?quick` to the end of the address. Cutscenes can be skipped with the space bar.
- Or [watch a robot play](https://zforzan.github.io/plaque-race-to-100/tests/watch.html) one whole short game by itself, from the first screen to the ending. It also shows the speed and takes about 3 minutes. On your own computer, open `tests/watch.html`.

## Controls

| Key | Action |
| :- | :- |
| Mouse | Steer. You swim where you look. |
| W, A, S, D | Swim in any direction. Let go to hover in place. |
| Shift or Space | Dash |
| Left click | Basic shot. Hold it to keep firing. |
| Right click | Close hit |
| Q | Plasmin Slash |
| E | Nitric Burst |
| R | Halo Guard |
| Esc or P | Pause |
| Space or a click | Skip a cutscene |
| Arrow keys and Enter | Move through the menus without a mouse |

Sound volume, mouse speed and graphics quality are in **Controls** on the main menu and on the pause screen. The game remembers them. The same place shows how many frames per second the game is running at.

## Story

![Opening cutscene: the family hangs a banner while Zandrew sits beside his cake](docs/opening.jpg)

It is 10:00 PM. Zandrew's family is hanging a "100" banner for tomorrow. He sits alone, looking at the cake, and puts a hand on his chest. The camera goes through his shirt, to his beating heart, and into one of its arteries.

A clock on the screen runs from 10:00 PM to 11:59 PM while you play. You can hear his family and the paramedics through the chest, so the story outside goes on during the fight.

## How the game works

```mermaid
flowchart TD
  A["Disclaimer, loading, main menu"] --> B["Opening scene"]
  B --> C["Phase 1: The Rupture"]
  C --> D["The plaque tears. Choose one skill upgrade."]
  D --> E["Phase 2: The Blockage"]
  E -->|"The clock reaches 11:59 PM"| F["Win scene"]
  E -->|"Blockage reaches 90%"| G["Lose scene"]
  F --> H["Results"]
  G --> H
```

### Phase 1: The Rupture (3 minutes)

![Phase 1: a slash flies at Devil cells that are biting the cracked plaque](docs/phase1.jpg)

Devil cells swim at the plaque and bite the thin cap that holds it closed. Stop them before they touch it. The meter shows **Cap Strength**, which starts at 100% and only goes down.

You cannot lose in Phase 1. The plaque always tears at the end, however well you play. What you protect decides how Phase 2 begins:

| Cap Strength left | Blockage at the start of Phase 2 | Upgrades to choose from |
| :- | :- | :- |
| 75 to 100% | 30% | 4 |
| 50 to 74% | 40% | 3 |
| 25 to 49% | 50% | 2 |
| 0 to 24% | 60% | 2 |

If Cap Strength reaches 0%, the plaque tears early.

### Phase 2: The Blockage (5 minutes)

![Phase 2: Weavers have spun strands across an artery that is closing](docs/phase2.jpg)

A clot now grows around the tear, and the opening really gets smaller as the **Blockage** meter rises.

| Blockage goes up when | Blockage goes down when |
| :- | :- |
| Time passes | You cut a finished strand (0.6% each) |
| A finished strand stays in place. Each one makes the clot grow faster. | |
| A Clumper sticks to the clot and joins it | |

It never goes below the number that Phase 2 started with. **At 90% the game ends at once.** If you keep it lower until the clock reaches 11:59 PM, the doctors open the artery and Zandrew lives.

### Good to know

- **Heartbeat surge.** Every beat pushes the blood forward. Dash with the surge to go farther. Dashing against it is shorter. The small heart monitor line turns gold when it comes.
- **Danger zone.** From 85% the picture gets darker, the sound is muffled and you swim more slowly.
- **Knocked out, not dead.** If your health runs out, you come back after 5 seconds. The Devil cells use that time.
- **Outside help.** In Phase 2, aspirin slows Clumpers, a blood thinner slows Weavers, and oxygen refills your health and skills. Harder levels get less help.
- **Cover.** Red blood cells and hard lumps of calcium stop shots. They belong to neither side.
- **Limits of the area.** Upstream, the incoming blood is too strong to swim against. Downstream, the artery is too narrow and dark.
- **Arrow.** When something is biting the plaque or spinning a strand behind you, a yellow arrow points to it.

### Endings

| Final blockage | Ending |
| :- | :- |
| Below 60% | He stands up at home and blows out the candles himself |
| 60 to 79% | He celebrates in his hospital bed with his family |
| 80 to 89% | He wakes up late in the day, weak, with one candle on a tray |
| 90% or more | He dies. The doctor gives the time of death, 11:59 PM |

A game that starts Phase 2 at 60% cannot reach the best ending, so Phase 1 matters.

![Best ending: Zandrew celebrates at home with his family](docs/birthday.jpg)

## Skills

| Key | Skill | What it does | Damage | Wait |
| :- | :- | :- | :- | :- |
| Left click | Basic shot | Short-range shots, six per second | 1 | None |
| Right click | Close hit | A strong hit at close range that knocks cells away | 3 | None |
| Q | Plasmin Slash | Flies forward and cuts everything in its path, including clot strands | 7 | 7 s |
| E | Nitric Burst | Throws nearby cells back, stuns them and widens the artery for 4 seconds | 2 | 12 s |
| R | Halo Guard | Lasts 6 seconds. Protects the plaque in Phase 1. Stops the clot from growing in Phase 2. | None | 28 s |

Between the phases you improve one of them:

| Upgrade | Effect |
| :- | :- |
| Plasmin Slash | Ready again in 4.5 seconds, and cuts a wider path |
| Nitric Burst | Reaches farther, hits harder and keeps the artery wide for 7 seconds |
| Halo Guard | Lasts 10 seconds |
| Basic shot | Fires two bolts at a time |

## Devil cells

| Cell | Phase | Health | What it does | Based on |
| :- | :- | :- | :- | :- |
| **Rusher** | 1 and 2 | 2 | Phase 1: swims at the plaque in groups. Phase 2: hunts you. It glows before it lunges. | Macrophages, immune cells whose enzymes weaken the cap of a plaque |
| **Borer** | 1 | 14 | Slow and tough. Drills into the plaque and does heavy damage. | Also macrophages, gathered where the cap is thinnest |
| **Weaver** | 2 | 6 | Spins strands across the artery | Fibrin, the net that holds a clot together |
| **Clumper** | 2 | 3 | Sticks to the clot and becomes part of it after a few seconds | Platelets, the cells that pile up on a tear |

The Angel cell is based on plasmin, the body's own clot-dissolving enzyme, and on nitric oxide, which relaxes arteries.

## Difficulty

![Difficulty screen with a map of the heart arteries](docs/difficulty.jpg)

Every level is named after a real heart condition. The map on the Difficulty screen shows where the blockage is.

| Level | Name | Real condition | Wave size | Blockage added per minute | Outside help |
| :- | :- | :- | :- | :- | :- |
| Easy | Unstable Angina | Less blood reaches the heart, but no heart muscle has died yet | 62% | 2.2% | 4 times |
| Medium | NSTEMI | A heart attack, usually from a partly blocked artery | 92% | 3.0% | 3 times |
| Hard | Widowmaker | A full blockage at the start of the LAD, the artery that feeds about half of the heart muscle | 140% | 3.6% | Once |
| Hardest | Left Main | The trunk that feeds the LAD and its neighbor is blocked | 175% | 4.2% | Never |

Left Main is locked until you beat Widowmaker. "Blockage added per minute" is the clot growing on its own, before strands and Clumpers.

## What is real and what is not

The first screen of the game says this:

> Angel cells and Devil cells are not real, and some science was changed for fun. This game is not medical advice. If you or someone near you has chest pain, call your local emergency number right away.

| Real | Changed for fun | Invented |
| :- | :- | :- |
| A plaque with a thin cap is the kind that tears. | Plaque takes years to build. The game covers two hours. | Angel cells and Devil cells |
| The clot on top of the tear blocks the artery, not the plaque itself. | A plaque does not always tear on schedule. Here it always does. | Cells with weapons and skills |
| Blood flow at rest stays close to normal until an artery is about 85 to 90% narrowed. That is why the danger zone starts at 85%. | Real patients do not die at an exact percentage. Here the line is 90%. | Cells that break a plaque by force |
| In heart arteries, the surge of blood comes while the heart relaxes. The current in the game follows this. | Real blood is too full of cells to see through. Here it is thinned out. | Fighting back a clot by hand |
| Doctors open the artery with a balloon and hold it open with a stent. | | |

The red blood cells use the shape that Evans and Fung measured in 1972.

**Sources**

- [Cleveland Clinic: Widowmaker heart attack](https://my.clevelandclinic.org/health/diseases/24507-widowmaker-heart-attack)
- [Cleveland Clinic: NSTEMI heart attack](https://my.clevelandclinic.org/health/diseases/22233-nstemi-heart-attack)
- [MSD Manual: Acute coronary syndromes](https://www.msdmanuals.com/en-sg/home/heart-and-blood-vessel-disorders/coronary-artery-disease/acute-coronary-syndromes-heart-attack-myocardial-infarction-unstable-angina)
- [UMass Memorial Health: Types of heart attacks](https://www.ummhealth.org/health-library/learning-about-different-types-of-heart-attacks)
- [PubMed Central: Plaque rupture and cap-weakening enzymes](https://pmc.ncbi.nlm.nih.gov/articles/PMC11273028)
- [PubMed Central: Artery narrowing and blood flow, adapted from Gould](https://pmc.ncbi.nlm.nih.gov/articles/PMC7992506/figure/F1)
- [NCBI Bookshelf: Coronary arteries and blood flow](https://ncbi.nlm.nih.gov/books/NBK482413)
- [Life in the Fast Lane: Left main blockage](https://litfl.com/another-widow-maker/)
- [MyHealth Alberta: Heart attack and aspirin](https://myhealth.alberta.ca/Health/pages/conditions.aspx?hwid=tx2300)
- Evans, E. and Fung, Y. C. (1972). Improved measurements of the erythrocyte geometry. *Microvascular Research*, 4, 335 to 347.

## How it was built

The game is plain HTML, CSS and JavaScript with one library, Three.js. There are no image, model or sound files. Everything you see and hear is made by code.

**WebGL2 parts**

- **The artery is shaped on the graphics card.** Each point of the wall stores the center line, its direction and its distance along the artery. The vertex shader rebuilds the position from those numbers on every frame. The pulse, the widening and the closing clot are only a few changing values, and no shape is sent again.
- **One shape, written twice.** The plaque and the clot use the same formulas in GLSL and in JavaScript, so what you see is also what you bump into.
- **Painted textures.** While the game loads, fragment shaders paint the wall, plaque and clot once into half-float render targets, with height in the alpha channel. A second pass turns the height into a normal map.
- **Instancing.** Red blood cells, each kind of Devil cell, the strands and the shots are drawn with instanced meshes, so a whole crowd costs one draw call.
- **Lighting.** The artery uses its own light model: a lamp on the player, warm light from upstream, wet highlights, a short flash for explosions, and fog that hides both ends.
- **Cracks.** The cap over the plaque is a transparent layer. Its shader draws more and wider cracks as Cap Strength falls.
- **Cutscenes.** The people and rooms are built from simple 3D shapes with standard Three.js materials and shadow maps.
- **Fast loading.** All shaders compile side by side in the background (`KHR_parallel_shader_compile`) while the shapes are built.
- **Steady speed.** The artery wall is drawn last, so the parts hidden behind the plaque, clot and cells are skipped. While loading, the game times a few pictures and chooses how sharp it can draw. During play it draws fewer pixels when the computer cannot keep up, and more when there is room.

| Graphics setting | Pixels drawn for each page pixel, at most | Textures | Smooth edges |
| :- | :- | :- | :- |
| Low | 0.8 | 512 | No |
| Medium (default) | 1.5 | 1024 | No |
| High | 2 | 1024 | Yes, with multisampling |

**Other parts**

- **Movement** uses the Pointer Lock API, so the mouse can turn forever. Browsers only allow this soon after a click or a key press, so the game asks when you press Play and keeps the mouse through the opening. A phase does not start until you can steer. If a browser never allows it, you steer by where the pointer is on the screen.
- **Collisions** use tube coordinates: distance along the artery, angle and distance from the center.
- **Sound** is made live with the Web Audio API: heartbeat, blood, skills, muffled voices, music and an original birthday tune.
- **The meters** are HTML and SVG on top of the canvas. The round meter is a slice through the artery.
- **Settings** and the Left Main unlock are kept in the browser's local storage.

## Project files

```text
index.html          The page: canvas, meters, menus and the list of scripts
css/style.css       How the menus and meters look
js/
  config.js         Every number that controls the game. Start here to change it.
  utils.js          Small math helpers and saving
  audio.js          All sounds and music
  shaders.js        All GLSL code
  materials.js      Paints the textures and builds the materials
  heart.js          The heartbeat that moves the blood, light and sound
  artery.js         The artery, plaque, clot, calcium and red blood cells
  effects.js        Sparks, flashes and shock waves
  player.js         Swimming, dashing, health and the glowing arms
  strands.js        Fibrin strands
  devils.js         The four Devil cells: shapes and behavior
  arsenal.js        The five attacks and skills
  hud.js            Meters, clock, messages and subtitles
  people.js         The family, the doctors and the furniture
  story.js          The cutscenes
  game.js           The rules, and moving from one part to the next
  input.js          Mouse and keyboard
  main.js           Loading, menus, settings and the main loop
lib/three.min.js    Three.js r188
fonts/              Two fonts and their licenses
tests/
  robot.js          A robot that plays the game, for testing
  watch.html        Opens the game with the robot
docs/               Pictures for this page
```

The scripts are ordinary `<script>` files, not modules. Browsers block modules when a page is opened by double-clicking, and this way the game still runs.

## Changing the game

Most changes only need `js/config.js`. Save the file and reload the page.

| To do this | Change this |
| :- | :- |
| Make a phase shorter or longer | `phase1Seconds`, `phase2Seconds` |
| Change when you lose | `loseAt` |
| Swim faster | `player.speed` |
| Make a skill ready sooner | `attacks.slash.cooldown` |
| Change who attacks and when | `waves` |
| Make a level easier | `scale`, `growth` and `help` in `DIFFICULTIES` |
| Change what the family says | `voices1`, `voices2` |

## Testing

**Rules and screens.** An automatic script opened the game in Chrome and used real clicks and key presses to go through every screen, both phases and the results. 29 checks cover the rules. Examples: the game ends the moment Blockage reaches 90%, the plaque tears even when nobody defends it, Left Main unlocks only after beating Widowmaker, settings survive a reload, and the game pauses when you switch windows. A second script checks how the game takes the mouse and gives it back: pressing Esc, switching windows, and browsers that refuse it. The menus and meters were checked at window sizes from 700 × 900 to 2560 × 1300.

**Speed.** Measured on a laptop with Intel HD Graphics 520, a small graphics chip from 2015, in Chrome on Windows with Medium graphics. `tests/watch.html` ran a whole game in a full window, twice:

| | |
| :- | :- |
| Phase 1 and Phase 2 | 59 to 60 frames per second, up to 1920 × 948 pixels |
| Cutscenes | 51 to 57 frames per second |
| Loading | About 9 seconds the first time, then 2 to 3 seconds |

The first version needed 18.5 seconds to load and 17 milliseconds to draw a 1280 × 720 picture. Drawing the same picture now takes 7.5 milliseconds. The biggest savings came from compiling the shaders side by side, making the normal maps from the finished paintings, and turning off multisampling by default.

**Balance.** The robot in `tests/robot.js` played every level with four levels of aim and reaction speed, ten games each. This is how many it won:

| Robot | Easy | Medium | Hard | Hardest |
| :- | :- | :- | :- | :- |
| Beginner | 10 of 10 | 0 of 10 | 0 of 10 | 0 of 10 |
| Casual | 10 of 10 | 10 of 10 | 8 of 10 | 0 of 10 |
| Good | 10 of 10 | 10 of 10 | 10 of 10 | 8 of 10 |
| Expert | 10 of 10 | 10 of 10 | 10 of 10 | 9 of 10 |

A robot does not play like a person, so these numbers are only a guide.

## Problems and fixes

| Problem | Fix |
| :- | :- |
| "This browser cannot run the game" | Update the browser, and turn on hardware acceleration in its settings. |
| The game is slow | Set **Graphics** to Low, close other tabs, and plug in the laptop. |
| The first start takes about 10 seconds | The browser prepares the graphics code once. The next start is much faster. |
| Windows asks about Sticky Keys | This happens when Shift is pressed five times quickly. Choose No, or dash with Space. |
| The mouse does not turn the view | Press P, then click **Resume**. |
| Pressing Esc again does not continue the game | Chrome wants a click before it hands the mouse back. Click **Resume** or press P. |
| No sound | Check **Sound volume** in the game and whether the browser tab is muted. |

Phones and tablets are not supported, because the game needs a mouse and a keyboard.

## Credits and licenses

- **Game idea, story, rules and design decisions:** Zandrew I. Morano
- **Code, shaders, 3D shapes and sounds:** written by Claude, an AI assistant by Anthropic, from the author's design plan and decisions
- **Three.js** r188: MIT license, in `lib/LICENSE-three.txt`
- **Sofia Sans Extra Condensed** and **Newsreader** fonts: SIL Open Font License 1.1, in `fonts/`

All people in the game are fictional.

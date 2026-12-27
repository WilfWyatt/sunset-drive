# Sunset Drive

A small 3D browser racing game. Plain JavaScript, Three.js and Vite.

Drive along a sunset road with bends and hills. Pick a mode, a course, a car type and a colour at the start menu, then use the keyboard or the touch buttons. The brake lights glow when you brake. Slow traffic shares the road: overtake it, pass close for near-miss points, and try not to crash. Every run moves from day into night. Weather starts partway through: rain wets the road on Sunset Hills, so it picks up the glow of the headlights and tail lights, and a dust storm rolls across Desert Dusk and lowers visibility. There are four modes: **Sprint**, where checkpoint gates add time to the clock, **Score run**, where you score 1,000 points in 90 seconds, **GT Race**, where you race three rival cars over two laps to the finish gate, and the **Daily** challenge: one fixed run for everyone each day, with a best for today and a result line you can copy.

## Courses

There are two courses: **Sunset Hills** and **Desert Dusk**. Pick one in the **Course** row of the start menu. The game remembers your last course. Both courses use the same loop length, so gates, traffic, rivals, medals, bests and timers work the same on each one.

- **Sunset Hills:** the green course. Round trees, pines and bushes stand beside the road, blue-grey hills sit on the skyline, and the sky turns from cool blue to orange and deep blue. Six bends, five hills and five **60** speed signs.
- **Desert Dusk:** the sandy course. A long right sweep, a pair of quick left-right flicks, a long left sweep and three tighter bends, with taller hills than Sunset Hills. The road runs through warm sand, saguaro cacti, warm boulders and dry scrub. The sky turns deep rose and amber, and flat red mesas stand on the horizon. Eight bends, six hills and four **60** speed signs.
- **Signs and barriers:** each course has its own bend warning signs, chevron boards, speed signs and red and white barriers, placed to match its own bends.
- **Weather:** Sunset Hills gets rain and a wet road; Desert Dusk gets a dust storm that lowers visibility and leaves the road dry.
- **Daily:** the Daily challenge picks the course for the day and locks the Course row.

## Play

Open **https://wilfwyatt.github.io/sunset-drive/**

It works on desktop and on a phone.

## Controls

- **Gas:** hold ↑ or W (or SPACE). Touch: **GAS**.
- **Steer:** ← and → (or A and D) for full lock. Touch: drag the knob behind the steering wheel. A small slide steers gently, the full width gives a sharp turn, and letting go centres the wheel.
- **Brake:** ↓ or S. Touch: **BRAKE**.
- **Start:** click **Start drive** or press ENTER.
- **Drive again:** press ENTER on the end card, or click **Drive again**.
- **Mute:** press M, or tap the speaker button. Sound stays off until you turn it back on.
- **Camera view:** press C, or tap the eye button, while driving to switch between chase, hood and far chase.
- **Snapshot:** press P, or tap the camera button, to save a postcard picture of the current view. It works in the garage and while driving.
- **Garage:** tap the garage button while driving to end the run and go back to the start menu. Your best results are kept, and you can swap car, colour or mode without reloading.
- **Pause:** press ESC, press Start on a gamepad, or tap the pause button while driving. Press ESC or Start again to resume. See Pause and options below.
- **Gamepad:** connect a standard gamepad and press a button. The left stick or D-pad steers, RT or A is gas, LT, B or X is brake, Start begins a run, pauses or resumes one, and Y changes the camera view. When you are not driving, the D-pad or left stick moves a ring between the buttons, A selects, and B closes the options panel.

## Cars

There are three bodies: **Coupe**, **GT** and **Muscle**. Each one comes in seven colours and has its own handling. The Coupe is open from the start; the other cars and the last three colours open as you win medals (see Medals and unlocks below). The Coupe is the balanced car. The GT has the highest top speed and the most grip, but its steering is heavier and it is slow off the line. The Muscle has the strongest launch, but it grips less at speed, slides more and has the lowest top speed. Every car is a 3D model built in code from shaped panels: paint, glass, chrome, rubber, rims and a number plate. The paint is a pixel-art palette texture in shade bands that follow the height of the body: deep shadow under the sills, shade on the lower body, the body colour on the main panels, then light and highlight on the cabin, roof and wings, with a one-pixel checker step between bands. The glass still picks up reflections from a small painted sky. The tail lamps, brake lamps, spoilers, exhausts and rear wings differ on each body. Each body has a windscreen, side windows and a rear window. On the player cars, a side stripe runs along the lower body and the roof is two-tone: a dark tone of the body colour over the cabin, with a slightly lighter shade on top. The stripe is cream on the darker paints and dark on the brighter paints. The front end has headlights, a grille with a chrome badge, and each body has its own rim: five slim spokes on the Coupe, six split spokes with a chrome lip on the GT, and five wide chrome spokes on the Muscle. Door seams, door handles, side vents and a rear badge finish the body, and the Muscle has a hood scoop. The body you pick in the start menu is the car you drive. The start menu shows the car in a garage scene of its own: pale wall, concrete floor, roller door, hanging lamps, tool chest, tyre stack and paint shelf. The camera looks down at the car from its front-right side. Drag left or right across the garage view to spin the car around, and let go to let it coast to a stop.

## Traffic and score

Slow cars, vans and pickups drive in all three lanes. They are slower than you, so weave past them.

- **Overtake:** +50 points.
- **Near miss:** +250 points. Pass close to a car without touching it.
- **Crash:** you lose most of your speed. The view shakes, the screen flashes red, and the car wobbles. You get no points for that car until it pulls ahead and you pass it again.

## Modes

Pick a mode at the start menu.

### Sprint

Race the clock from gate to gate. The run starts with 20 seconds on the clock. Checkpoint gates stand across the road at fixed points on the loop: two striped posts and a **CHECKPOINT** banner. The gate on the start line stays hidden at the start of a run, so it never sits over your car. Each gate you drive under adds 3 seconds, with a big gold toast and a short chime. If the clock reaches zero, the run ends. A full-throttle, clean drive slowly loses time, because a gate takes about 3.6 seconds to reach; a crash or a slow patch costs more.

- The sun drops with distance, not with the clock: the further you drive, the lower it gets, so every Sprint runs from day into night. Weather starts later on the road: rain on Sunset Hills, a dust storm on Desert Dusk.
- The top of the screen shows the clock, the number of gates reached, a gold bar that fills toward the next gate, and your best gate count and best distance.
- The end card shows the gates reached, the distance driven, and your best results. Choose **Drive again** or **Change car**.

### GT Race

Race three computer rivals over 2 laps, from day into night. You start on the back row of the grid at the start line, and the rivals start ahead of you. The first car to cross the finish line at the end of lap 2 wins.

- **Rivals:** Blaze (GT, Tangerine), Nova (Coupe, Ocean Blue) and Tank (Muscle, Lagoon). They brake for bends, steer around traffic and move over for you when you come up behind them. Their brake lamps glow when they brake. A rival that runs into your rear slows itself; a rival ahead or alongside is a crash.
- **Rival pace:** the **Rival pace** option sets how fast the rivals drive in GT Race: **Easy**, **Normal** (the default) or **Fast**. Easy slows every rival down and Fast speeds every rival up. The picker sits in the options panel, on the start menu and on the pause card, and the game remembers the choice.
- **Finish line:** the start/finish line has a red **FINISH** gantry with chequered posts and a chequered strip across the road. It stays hidden at the start of a race. The other gates are checkpoints. A gold toast says **Final lap!** when you cross the finish line for the last lap.
- **Top of the screen:** the race clock counts up, the place shows 1st to 4th of 4, the bar fills toward the finish gate, and the row below shows all four cars in live order. The right pill shows the lap (1/2 or 2/2).
- **Finish card:** shows your place, your time, and your best place and best time. Choose **Race again** or **Change car**.

### Score run

Each run lasts 90 seconds. Score 1,000 points before the timer runs out.

- The timer counts down at the top of the screen. It turns red in the last 10 seconds.
- The goal bar fills as your score gets closer to 1,000 points. When you reach the goal, the bar turns green and a toast says **Goal reached!** Keep driving to add more points until the timer runs out.
- The sun drops with the timer: the sky turns from blue to gold, orange and then deep blue.
- When time runs out, the end card shows the result, your score, your distance, and your best results. Choose **Drive again** or **Change car**.

### Daily challenge

One fixed run for everyone each day. The game uses your device date to pick the daily run: everyone on the same date gets the same car, the same course and the same traffic, and no server is needed.

- **Today's car:** the start menu picks the daily body and colour for you, and the car type and colour pickers lock while you are in Daily. The menu note shows today's car, colour, course and date.
- **Today's course:** the daily seed also picks the course for the day. The Course row locks to that road while you are in Daily, and the menu note names it.
- **Today's traffic:** the traffic cars start at fixed places for the day, so the same gaps and passes are there for everyone. Other modes start each run with the plain traffic layout.
- **The run:** 90 seconds, 1,000 points, the same rules as Score run. The top of the screen shows the clock, your score out of 1,000, and your best score and best distance for today.
- **Best today:** the game saves your best score and best distance for today only in the browser. When the date changes, the daily best starts again from zero.
- **Result line:** the end card has a **Copy result** button. It copies a short line, like `Sunset Drive Daily · 27 Dec 2026 · 734 pts · 1,203 m`, ready to paste in a chat. The card also shows **Best today** and **Best today dist**.
- **No ghost:** the daily challenge does not record or show a ghost car.

### Ghost car

In Sprint and Score run, a see-through car drives your best run beside you, so you can race yourself. It starts on the line with you and follows the same line and speed as your best run, without lights, smoke or sound. The ghost cannot crash into you or block you.

While you drive in Sprint or Score run on either course, the panel at the top of the screen shows how far ahead of or behind the ghost you are, in metres, for example **Ghost Ahead 24 m** or **Ghost Behind 8 m**. It shows **Even** when you are level with the ghost.

The game records each run as you drive. Each car keeps its own ghost in each of the two modes and on each course, so a ghost from Desert Dusk never plays on Sunset Hills. When a run sets a new best for that car, mode and course (best gates or best distance in Sprint, best score or best distance in Score run), that run becomes the ghost for your next run in that car, mode and course. The game saves the ghost in the browser and keeps it for next time. Ghosts saved before Desert Dusk was added still play on Sunset Hills. GT Race and the Daily challenge have no ghost.

## Medals and unlocks

Each car can win nine medals: three in Score run, three in Sprint and three in GT Race. Each set has **Bronze**, **Silver** and **Gold**. The targets are per car:

- **Score run (points):** Coupe 500 / 750 / 1,000 · GT 550 / 800 / 1,000 · Muscle 450 / 700 / 950.
- **Sprint (gates):** Coupe 8 / 12 / 16 · GT 8 / 12 / 16 · Muscle 7 / 11 / 15.
- **GT Race (finish place in that car):** 3rd / 2nd / 1st. A 4th place wins no medal.

When a run wins a new medal, the end card shows a gold tag, for example **Silver medal!**. The tag also names any car or colour that the medal opened. The Daily challenge gives no medals.

The garage shows the medals each car has won, for example **Medals 1/9**, and the best score and best Sprint gates for the chosen car beside the Car type label (for example **Score 520 · Sprint 8**). Cars and colours open as you win medals:

- **Coupe:** open from the start.
- **GT:** opens at 2 medals in total.
- **Muscle:** opens at 5 medals in total.
- **Colours:** the first four colours are open on every car. Lagoon opens at 1 medal with that car, Midnight at 3 and Pearl at 5.

A locked car or colour is dimmed and shows what it needs. Tap it in the garage to see how many medals you have now. The Daily challenge always drives the car and colour of the day, even if they are still locked for you.

## Best results

The game saves your best results in your browser (local storage). Score run keeps a best score and a best distance for each car. Sprint keeps a best gate count and a best distance for each car. GT Race keeps a best place and a best time, and a best place for each car for its race medal. The Daily challenge keeps a best score and a best distance for today only. The top of the screen shows the bests for the car and mode you are in, and the **New best!** tag shows on the end card when you beat one. On the first run after per-car records, old shared bests move to the Coupe, and so does the shared GT Race best place.

The game also remembers your last mode, course, car type and colour. The next time you open the game, the start menu opens on the same choice. In Daily, the Course row shows the daily course, and your own course pick is kept for the other modes.

## Pause and options

- **Pause:** press ESC, press Start on a gamepad, or tap the pause button on the right of the screen. The run stops: the road, the clock, the rivals, the weather and the engine sound all hold still. The pause card has four buttons: **Resume** continues the run, **Restart run** starts the same car and mode again from the start line, **Garage** ends the run and goes back to the start menu, and **Options** opens the options panel.
- **Options:** open the options panel from the **Options** button on the start menu or from the pause card. Press ESC or **Done** to close it.
  - **Reduce screen shake:** when on, the camera shake on grass, crashes and barrier hits is softer. It is off by default.
  - **Vibration and rumble:** when on, a crash or a barrier hit vibrates a phone and rumbles a gamepad. Turn it off to stop both.
  - **Rival pace:** chooses **Easy**, **Normal** or **Fast** for the GT Race rivals. Normal is the default. Easy makes the rivals slower, and Fast makes them faster. The change applies from the next rival move, so it also works on a paused race.
  - **Sound level:** a slider from 0% to 100% sets how loud the game is. Mute (M or the speaker button) still turns all sound off. Raising the slider above 0% turns mute off.

The game saves the options and the sound level in the browser (local storage) and loads them next time.

## Camera views and postcards

- **Chase:** the default view, behind and above the car.
- **Hood:** a low view from the windscreen. The car is hidden and the road fills the screen.
- **Far chase:** further back and higher, so more of the road and traffic shows.
- **Postcard:** the camera button saves a PNG picture called `sunset-drive-postcard.png`. It frames the current view in a cream postcard with a title and the car and run details.

## Gamepad and phone feedback

- **Gamepad:** the game reads any standard gamepad that the browser reports. The controls work in the garage and while driving, so Start can begin a run from the start menu or from the end card. While a pad holds gas or brake, the matching touch button lights up.
- **Pad hint:** when a gamepad connects, a short hint lists the pad controls: left stick to steer, RT to go, LT to brake, Start to drive and Y for the camera, D-pad for menus and A to select. The hint goes away after the first pad use, after nine seconds, or when the pad is unplugged.
- **Pad menu:** when no run is active, the D-pad or left stick moves an orange ring between the buttons in the start menu, the end card, the pause card and the options panel. A selects the ringed button, Start drives or pauses, and B closes the options panel. Locked cars, locked colours and the Daily pickers are skipped.
- **Sound with a pad:** any pad press asks to start sound. Chrome lets audio start with the pad alone. If a browser still blocks audio until a real tap or key press, a note on the screen says so, and the next tap or key turns sound on.
- **Phone vibration:** on a phone, a crash gives a short vibration, and a brush with a bend barrier gives a lighter one. Browsers that do not support vibration skip it. The **Vibration and rumble** option turns it off.
- **Gamepad rumble:** on a gamepad that supports it, a crash and a barrier hit give a short rumble. The **Vibration and rumble** option turns it off.

## Handling

- **Per-car feel:** each body has its own top speed, engine push, braking bite, steering rate, tyre grip and slide. Top speeds are about 184 km/h for the Coupe, 192 km/h for the GT and 176 km/h for the Muscle. In the start menu, the note under each body name sums up how it drives.
- **Steering:** the wheel is analogue. A small push of the slider gives a gentle turn, and the full width gives full lock; arrow keys are always full lock. The car keeps some of its sideways speed, so it slides a little before it takes the line you ask for.
- **Grip:** the tyres grip best at low speed. They grip less at top speed, on the grass beside the road, and while you brake.
- **Slide:** a hard turn at speed, grass or the brake makes the car slide more. On the road, the rear tyres squeal and make smoke. A slide also scrubs off a little speed.
- **Ground and barriers:** the ground beside the road and the bend barriers slow the car, but they never hold it at a full stop. You can always steer back onto the road.
- **Bends:** bends push the car toward the outside. Steer into the bend and start early.

## Dusk

Every run starts in daylight and ends at night. In Score run the sun sinks toward the skyline and sets as the timer counts down; in Sprint it sinks as you drive. The sky turns from blue to gold, orange and then deep blue, the skyline and scenery darken, and stars come out. Each course has its own colours: cool blue and green on Sunset Hills, dusty rose and amber on Desert Dusk, with flat red mesas on its skyline.

- **Headlights:** as the light fades, your headlights come on and throw two pools of light on the road ahead. The beams point straight ahead, so on a bend they stay straight and reach across the edge of the road. Traffic cars switch on their lights too.
- **Brake lights:** your rear lamps glow red in the dark. They glow much brighter when you brake, so your car and the cars ahead stand out.

## Rain and the wet road

On Sunset Hills, rain starts a little after the run begins and gets heavier as the sun sinks. The sky stays the same, but the light drops, the haze closes in, and the road turns dark and glossy.

- **Rain:** pale streaks of water fall around the view for the rest of the run.
- **Headlights:** the light pools in front of your car and the traffic cars shine brighter on the wet road.
- **Tail lights:** each traffic car leaves two red streaks on the wet road behind it. A streak dims with the haze as the car drives away. Your own rear lamps leave a red glow on the road under the car, and it grows much stronger when you brake.
- **Sky sheen:** the far road picks up the colour of the sky near the horizon, so the wet tarmac shines as it fades into the haze.

## Dust storm on Desert Dusk

On Desert Dusk, a dust storm rises in place of rain. It starts a little after the run begins, grows as the sun sinks, and lasts to the end of the run. The sky keeps its rose and amber colours but dims, sand blows across the road, and the haze closes in much more than rain does on Sunset Hills.

- **Dust:** pale streaks of sand gust sideways across the view, and low clouds of grit roll over the road.
- **Visibility:** the far road, traffic, signs, barriers and mesas fade into the dust. At full strength the haze closes in about half as far as on a clear road, so read each bend early and brake sooner.
- **Dry road:** no rain falls, so the road stays dry. It keeps its normal colour, with no glossy sheen and no tail light streaks on the tarmac.
- **Lights:** headlights and brake lights still come on as the sun sinks, and the dim, dusty air makes them stand out.

## Pixel art

The ground and the road are drawn from small pixel-art tiles. Each texel is a hard block of colour, drawn with nearest-neighbour filtering, so the pixels stay sharp. Sunset Hills uses a grass tile with tufts and blades of grass; Desert Dusk uses a sand tile with soft patches, wind ripples, pebbles and grains. The tarmac tile adds grain to the road surface. The dusk shade applies on top of the tiles on both courses; on Sunset Hills, the darker wet road and the sky sheen apply too. The trees, bushes, cacti, rocks, scrub and signs are 2D pixel-art sprites.

The car bodies are 3D models with pixel-art paint. The paint uses the same hard-pixel look as the scenery: each body colour is a palette texture in shade bands with checker steps, drawn with nearest-neighbour filtering. Your car, the traffic hatch, van and pickup, and the three GT Race rivals all use it. The glass, chrome, rims, rubber and lamps keep their smooth 3D materials. The see-through ghost car uses one pale flat colour.

## Roadside
The sides of the road are filled with 2D pixel-art scenery. On Sunset Hills, round trees, pines and low bushes stand up to three rows deep. On Desert Dusk, saguaro cacti, warm boulders and dry scrub sit on the sand, with cacti, rocks and scrub farther out. The straights have road signs: a **SUNSET DRIVE** route sign and **60** speed signs. Each bend has a yellow warning sign before it, red and white barriers on the outside of the turn, and chevron boards that point the way through it. The bend barriers stop the car sideways: it cannot drive through them, and it loses speed when it hits one. The signs, trees and bushes do not block the car.

## Sound

The game makes its own sounds in your browser with the Web Audio API. There are no sound files.

- **Engine:** a low note that rises in pitch with your speed.
- **Tyre squeal:** a hiss that rises when the car slides on the road.
- **Overtake:** a short, soft whoosh as a traffic car goes by.
- **Near miss:** a longer, brighter whoosh.
- **Crash:** a thump and a crunch. A barrier hit is a lighter bump.
- **Checkpoint gate:** a bright two-note blip when a Sprint gate adds time.
- **Goal:** a rising chime when you reach 1,000 points, and a tone when the timer runs out.

The browser starts sound after your first tap, click or key press. Use the speaker button or the M key to mute and unmute. The game remembers the setting. Use the **Sound level** slider in Options to set how loud the game is.

## Run locally

```sh
npm install
npm run dev
```

Open the address that Vite prints (usually `http://localhost:5173`).

## Build

```sh
npm run build
npm run preview
```

The built site is written to `dist/`. Every push to `main` deploys it to GitHub Pages.

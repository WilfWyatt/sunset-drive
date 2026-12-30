# Sunset Drive

A small 3D browser racing game. Plain JavaScript, Three.js and Vite.

Drive along a sunset road with bends and hills. Pick a race type, course, car and colour in the start steps, then use the keyboard or the touch buttons. The brake lights glow when you brake. Slow traffic shares the road: overtake it, pass close for near-miss points, and try not to crash. Every run moves from day into night. Weather starts partway through and changes through each run: rain on Sunset Hills, Forest Road and Autumn Valley, a dust storm on Desert Dusk and snow on Frozen Tundra. There are seven modes: **Sprint**, where checkpoint gates add time to the clock, **Score run**, where you score 1,000 points in 90 seconds, **GT Race**, where you race three rival cars over two laps to the finish gate, **Drift**, where you slide a dedicated drift loop for points, the **Sunset Cup**, a linked four-round series with a trophy, the **Daily** challenge: one fixed run for everyone each day, with a best for today and a result line you can copy, and **Free drive**: no clock, no records, no rivals.

## Courses

There are five courses: **Sunset Hills**, **Desert Dusk**, **Forest Road**, **Frozen Tundra** and **Autumn Valley**. Pick one on the **Course** step of the start menu. The game remembers your last course. All five courses use the same loop length, so gates, traffic, rivals, medals, bests and timers work the same on each one.

Drift mode has its own five **drift loops**, one for each zone: **Sunset Hills Drift**, **Desert Dusk Drift**, **Forest Road Drift**, **Frozen Tundra Drift** and **Autumn Valley Drift**. Each is a closed circuit of sharper linked bends spaced by a short straight (so you can straighten the wheels and start the next drift cleanly), with a short straight at the start line, gentle hills and no side roads. The drift-loop bends are sharper than the main-road bends, so a car cannot take them at full speed. Pick one on the Course step in Drift mode (the other modes never show them); the game remembers your drift loop. Drift loops share the zone look, sky, weather and scenery of their zone.

- **Sunset Hills:** the green course. Six bends, five hills, five **60** speed signs and three junctions.
- **Desert Dusk:** the sandy course. A long right sweep, a pair of quick left-right flicks, a long left sweep and three tighter bends, with taller hills than Sunset Hills. Eight bends, six hills, four **60** speed signs and three junctions. The sky turns deep rose and amber.
- **Forest Road:** a forestry road through dense pines. Nine bends, six hills, three **60** speed signs, log piles, stumps, ferns, low mist and three junctions. The skyline is a wall of dark pines.
- **Frozen Tundra:** a cold snow course. Seven bends, six hills, three **60** speed signs, snow-capped rocks, dwarf trees, marker posts and three junctions. Snow peaks line the skyline.
- **Autumn Valley:** a warm valley run through amber trees. Three gentle sweeps, a pair of quick left-right flicks and two tighter bends, with seven bends, six hills, four **60** speed signs, amber maples, gold trees, hay bales, pumpkins, low mist and three junctions. Round maple crowns line the skyline.
- **Junctions:** each course has three junctions: two T junctions and one crossroads. Each side road is a full road like the main road: same tarmac, red and white kerbs and centre dashes, with rounded corners at the mouth, a double broken give-way line and a yellow warning sign before it. Side roads are scenery only: the race line stays on the main road.
- **Signs and barriers:** each course has its own bend warning signs, chevron boards, speed signs and red and white barriers, placed to match its own bends and junctions.
- **Weather:** Sunset Hills gets rain, Desert Dusk a dust storm, Forest Road rain and mist, Frozen Tundra snow, and Autumn Valley rain and low mist. Weather changes through each run (see Weather below).
- **Daily:** the Daily challenge picks the course for the day and locks the Course row.

## Play

Open **https://wilfwyatt.github.io/sunset-drive/**

It works on desktop and phone. To install it, use the browser menu or tap **Install app** in the start menu when it shows. After the first visit, it plays offline.

## Controls

- **Gas:** hold ↑ or W (or SPACE). Touch: **GAS**.
- **Steer:** ← and → (or A and D) for full lock. Touch: drag the knob behind the steering wheel. A small slide steers gently, the full width gives a sharp turn, and letting go centres the wheel. In Options, **Touch steering** can change touch steering to drag on the steering half of the screen or tilt the phone, and **Left-handed layout** swaps the wheel and the pedals.
- **Brake:** ↓ or S. Touch: **BRAKE**.
- **Drift:** in Drift mode only, press SHIFT (left or right), pad RB, or touch **DRIFT** above the brake at 64 km/h or more to kick the tail out. The drift then holds on its own. Keep your speed in the band, and straighten the wheels to end it. Let go of the button before you start a new drift. The DRIFT button is hidden and Shift or RB does nothing in the other modes.
- **Start:** step through the full-screen menu to the car and start the drive. Each run opens with a 3-2-1-GO!! countdown and a short tip under the numbers.
- **Drive again:** press ENTER on the end card, or click **Drive again**.
- **Mute:** press M, or tap the speaker button. All sound, music too, stays off until you turn it back on.
- **Camera view:** press C, or tap the eye button, while driving to switch between chase, hood and far chase. The game remembers your last view.
- **Snapshot:** press P, or tap the camera button, to save a postcard picture of the current view. It works in the garage and while driving. On a phone, it opens the share sheet with the PNG when supported.
- **Garage:** tap the garage button while driving. The game asks **End this run?** first, so a wrong tap does not end the run. Tap **Keep driving** to stay on the road, or **End run** to go back to the start menu. Your best results are kept, and you can swap car, colour or mode without reloading.
- **Pause:** press ESC, press Start on a gamepad, or tap the pause button while driving. Press ESC or Start again to resume. See Pause and options below.
- **Gamepad:** connect a standard gamepad and press a button. The left stick or D-pad steers, RT or A is gas, LT, B or X is brake, RB is the drift button in Drift mode, Start begins a run, pauses or resumes one, and Y changes the camera view. Menus use the D-pad as below.

## Cars

There are four bodies: **Coupe**, **GT**, **Muscle** and **Roadster**. Each comes in seven colours and has its own handling. The Coupe is open from the start; the other cars and the last three colours open as you win medals (see Medals and unlocks below). The Coupe is balanced. The GT has the highest top speed and most grip, but heavier steering and a slow start. The Muscle launches hardest, but grips less at speed, slides more and has the lowest top speed. The Roadster has an open top, the lightest and quickest steering and a brisk launch, with a lower top speed than the Coupe. Every car is a 3D model built in code, with pixel-art paint in shade bands, a lower cabin, wider mudguards with painted arch lips and a sharper spoiler or wing. Lamps, spoilers, exhausts and rear wings differ on each body. Player cars start with a side stripe, a darker roof or top section and their own rim design; the Muscle has a hood scoop, and the Roadster has an open cabin with two seats, chrome roll hoops, a chrome windscreen frame and wire wheels. Parts in the garage can change the stripes, roof colour, rims and window tint (see Car customisation below). The garage has a pale wall, concrete floor, roller door, lamps, tool chest, tyre stack and paint shelf; drag across the view to spin the car, then let go to coast to a stop.

## Traffic and score

Hatches, vans, pickups, buses, trucks and motorbikes drive in all three lanes, in twelve paint colours. Each is a rounded 3D model with slanted screens, glass, painted arch lips and bumpers: the hatch has a raked windscreen and hatch screen, the van has a short bonnet, a deeply raked windscreen, a roof rack and split rear doors, and the pickup has an open cargo bed with rails. The bus has a long body with side windows and a rear window, the truck has a cab and a box cargo body, and the motorbike has a rider with a helmet, one tail lamp and indicators. Lane 2 (right) and the centre lane carry the long vehicles; the left lane keeps a small car in the first slot. They are slower than you, so weave past them. Cars blink an amber indicator, then change lanes slowly. Their brake lights glow when they slow for traffic. When a faster car comes up behind, a slow car moves over to a free side lane, or eases off with its brake lights on if both side lanes are taken.

- **Overtake:** +50 points.
- **Near miss:** +250 points. Pass close to a car without touching it.
- **Combo multiplier:** each overtake or near miss in a row raises the multiplier by one step, up to ×5. The first pass scores ×1, the second scores ×2, and the fifth and later passes score ×5. A badge in the score pill shows the combo from ×2 up. A crash resets the multiplier to ×1, and so does a new run. Sprint and the Daily challenge use the same combo; GT Race and Free drive give no score points.
- **Crash:** you lose most of your speed. The view shakes, the screen flashes red, and the car wobbles. You get no points for that car until it pulls ahead and you pass it again. A crash also resets your combo.

## Modes

Pick a mode at the start menu.

### Sprint

Race the clock from gate to gate. The run starts with 20 seconds on the clock. Checkpoint gates stand across the road at fixed steps: two striped posts and a **CHECKPOINT** banner. The start-line gate stays hidden at the start, so it never sits over your car. Each gate you drive under adds 3 seconds, with a big gold toast and a short chime. If the clock reaches zero, the run ends. A full-throttle, clean drive slowly loses time, because a gate takes about 3.6 seconds to reach; a crash or a slow patch costs more.

- **Faster traffic:** three cars drive faster than the rest and pass slower cars; slower cars move over for them, or ease off when boxed in.
- The sun drops with distance, not with the clock: the further you drive, the lower it gets, so every Sprint runs from day into night. Weather starts later on the road; its type depends on the course.
- The top of the screen shows the clock, the number of gates reached, a gold bar that fills toward the next gate, and your best gate count and best distance.
- The end card shows gates, distance and your best results. Choose **Drive again** or **Change car**.

### GT Race

Race three computer rivals over 2 laps, from day into night. You start on the back row of the grid at the start line, and the rivals start ahead of you. The first car to cross the finish line at the end of lap 2 wins.

- **Rivals:** Blaze (GT, Tangerine), Nova (Coupe, Ocean Blue) and Tank (Muscle, Lagoon). They brake for bends, steer around traffic and move over when you catch them. They read the road further ahead the faster they go, start a lane change early to pass traffic, leave a longer gap around buses and trucks, and pass on the other side of a car that is moving over. Their brake lamps glow; a rival that runs into your rear slows itself, while one ahead or alongside is a crash.
- **Rival pace:** the **Rival pace** option sets how fast the rivals drive in GT Race: **Easy**, **Normal** (the default) or **Fast**. Easy slows every rival and Fast speeds every rival up. The game remembers the choice.
- **Finish line:** the start/finish line has a red **FINISH** gantry with chequered posts and a chequered strip across the road; it stays hidden at the start. The other gates are checkpoints. A gold toast says **Final lap!** on the last lap.
- **Lap times:** each lap shows a gold toast with its time, for example **Lap 1: 0:43.5**. The finish card note shows your best lap, and your best lap on each course is saved.
- **Top of the screen:** the race clock counts up, the place shows 1st to 4th, the bar fills toward the finish gate, and the row below shows all four cars in order. The right pill shows the lap.
- **Finish card:** shows your place, your time and your best place and best time, with your best lap in the note. Choose **Race again** or **Change car**.

### Drift

Drift has its own five closed loops, one per zone, with no traffic, rivals or ghost. Pick a drift loop, car and colour, then slide the bends for drift points over 2 laps from day into night. Score run, Sprint, GT Race, the Cup, the Daily and Free drive have no drift button and no drift rewards.

- **Start a drift:** press **DRIFT** (Shift, pad RB or the DRIFT touch button) in a bend while the car is moving at 64 km/h or more. The tail kicks out toward the bend (or the way you steer) and the car body swings into the slide; steer into the bend to hold the line.
- **Holds on its own:** once a drift starts, it stays active without holding the button. It ends only when the speed is too high, too low, or the wheels are straightened. You must let go of the button before a new drift can start.
- **Speed band:** the drift holds while the speed stays between 64 and 136 km/h. The top pill shows the lap (`1/2`), your speed out of 136 and a bar with the band in gold; the fill turns grey below the band and red above it.
- **Points:** while drifting in the band you earn 22 to 40 drift points every second, more near the middle of the band. The **Drift** pill shows your live total. A drift also scrubs off speed, so use the throttle and brake to stay in the band.
- **Too slow (under 64 km/h) or straightening the wheels:** the car straightens up, the drift ends and its points stay on your score, with a blue **Drift +N** toast. Steering into the bend above about half lock counts as a turn; the drift ends when you then ease the wheels back toward centre.
- **Too fast (over 136 km/h):** the car spins out in a full 360° over about a second, turning the way the drift started. The drift ends and the points from that drift are lost, with a **Spin out! -N pts** toast. The pedals do nothing until the spin ends. Let go of the button and press it again to start a new drift.
- **Laps and bests:** the end card shows drift points, distance, best drift and best distance. Best drift and best distance are saved for each drift loop (not per car), shown on the HUD and in the start menu. Drift bests give no medals, XP or ghosts. In the menu, the Course step lists the five drift loops, the medal box is hidden and the line above the car list shows the drift best for the loop.

### Score run

Each run lasts 90 seconds. Score 1,000 points before the timer runs out.

- The timer counts down at the top of the screen. It turns red in the last 10 seconds.
- The goal bar fills as your score gets closer to 1,000 points. When you reach the goal, the bar turns green and a toast says **Goal reached!** Keep driving to add more points until the timer runs out.
- The sun drops with the timer: the sky turns from blue to gold, orange and then deep blue.
- When time runs out, the end card shows the result, your score, your distance, and your best results. Choose **Drive again** or **Change car**.

### Sunset Cup

The Sunset Cup is a saved series of four linked rounds, each on its own course, with a trophy at the end.

- **Rounds:** round 1 is Sprint on Sunset Hills, round 2 is Score run on Desert Dusk, round 3 is GT Race on Forest Road and round 4 is Sprint on Frozen Tundra. Each round starts with its own countdown on its own course.
- **Car and look:** pick the car, colour and parts for the cup in the usual way. The car you pick drives every round unless you change it between rounds.
- **Locked course:** the Course step shows the course of the next round and locks the course cards, like the Daily challenge. The car and colour stay open.
- **Cup points:** each round adds points from the medal you win in that run: Bronze 40, Silver 70, Gold 100, no medal 0. The medal targets are the normal per-car targets.
- **Linked runs:** after each round the end card shows the round points, your cup total and the next round. Press **Next round** to start it, or **Change car** to go back to the menu. Your cup progress is saved, so you can leave and carry on at the next round later.
- **Trophy:** finishing round 4 completes the cup. The trophy is Gold at 320 points or more, Silver at 220 or more, and Bronze for any finish. The end card shows the trophy; the driver card shows the rounds, points and your best trophy.
- **New cup and restart:** after the trophy, **New cup** starts a new series from round 1 and keeps your best trophy. The driver card has **Restart** to start the current series again from round 1; the best trophy stays.
- **Normal rewards:** cup rounds still save bests, medals, XP and ghosts under the round's mode and course, as a normal run does. The cup does not include the Daily challenge.

### Free drive

No clock, no records and no rivals. Pick any course, car and colour, then drive: the road, live weather, traffic and music are all on, and traffic still gives way to you. Overtakes and near misses give no points, bests are not saved and there is no ghost or end card. The sky cycles from day to night and back over two laps, so the weather builds and clears as you drive. To stop, pause and pick **Garage**, then **End run**. **Restart run** on the pause card puts you back on the road.

### Daily challenge

One fixed run for everyone each day. The game uses your device date to pick it: everyone on the same date gets the same car, course and traffic. No server is needed.

- **Today's car:** the start menu picks the daily body and colour, and locks the car type and colour pickers. The menu note shows today's car, colour, course and date.
- **Today's course:** the daily seed picks the course for the day and locks the Course row to it.
- **Today's traffic:** traffic cars start at fixed places and follow the same lane changes for the day, so everyone gets the same gaps and passes. Other modes start each run with the plain traffic layout.
- **The run:** 90 seconds, 1,000 points, the same rules as Score run. The top of the screen shows the clock, your score out of 1,000, and your best score and best distance for today.
- **Best today:** the game saves your best score and distance for today only. When the date changes, the daily best starts from zero.
- **Streak and week:** the driver card shows your Daily streak and a week row for the last seven days. A finished Daily run adds a day to the streak, and a second run on the same day keeps it. A missed day starts the streak again at 1. The best streak is kept. Each week cell shows that day's score, or a dash for a day with no Daily run, and today has an orange ring.
- **Past results:** the game keeps your last seven Daily results, one per day with your best score and distance for that day. The end card shows the streak after a Daily run, for example **Daily streak: 4 days!** or **Daily streak: 2 days · Best 9**. Reset progress clears the streak and past results.
- **Result line:** the end card has a **Copy result** button. It copies a short line, like `Sunset Drive Daily · 27 Dec 2026 · 734 pts · 1,203 m`. The card also shows **Best today** and **Best today dist**. On a phone, **Share result** shares the same line and a link.
- **No ghost:** the daily challenge does not record or show a ghost car.

### Ghost car

In Sprint, Score run and GT Race, a see-through car drives your best run beside you. It starts on the line with you and follows the same line and speed, without lights, smoke or sound. The ghost cannot crash into you or block you.

The top panel shows your gap to the ghost in metres, for example **Ghost Ahead 24 m** or **Ghost Behind 8 m**, and **Even** when level.

Each car keeps its own ghost for each mode and course. When a run sets a new best (gates or distance in Sprint, score or distance in Score run, place or time in GT Race), that run becomes the ghost for your next run, saved in the browser. Drift and the Daily challenge have no ghost.

## Medals and unlocks

Each car can win nine medals on each course: three in Score run, three in Sprint and three in GT Race. Each set has **Bronze**, **Silver** and **Gold**; targets are per car:

- **Score run (points):** Coupe 500 / 750 / 1,000 · GT 550 / 800 / 1,000 · Muscle 450 / 700 / 950 · Roadster 500 / 760 / 1,000.
- **Sprint (gates):** Coupe 8 / 12 / 16 · GT 8 / 12 / 16 · Muscle 7 / 11 / 15 · Roadster 8 / 12 / 16.
- **GT Race (finish place in that car):** 3rd / 2nd / 1st. A 4th place wins no medal.

When a run wins a new medal, the end card shows a gold tag, for example **Silver medal!**. The tag also names any car or colour that the medal opened. The Daily challenge gives no medals.

The garage shows medals for the chosen course (for example **Medals 1/9**), plus the best score and Sprint gates for that car and course beside the Car type label (for example **Score 520 · Sprint 8**). Nine slots show the chosen car's medals on that course for **Score**, **Sprint** and **GT Race**, and the next unlock, for example **Next: Lagoon at 1 medal**. Car and colour unlocks count medals from all five courses.

- **Coupe:** open from the start.
- **GT:** opens at 2 medals in total.
- **Muscle:** opens at 5 medals in total.
- **Roadster:** opens at 20 medals in total.
- **Colours:** the first four colours are open on every car. Lagoon opens at 1 medal with that car, Midnight at 3 and Pearl at 5.

A locked car or colour is dimmed and shows what it needs. Tap it to see how many medals you have now. The Daily challenge always drives the car and colour of the day, even if locked.

## Car customisation

Tap **Personalise** in the header of the **Car & colour** screen to open the **Personalise** screen. It shares the car panel and the garage view, so the car on the right changes as soon as you pick a part. **Done** or **Back** returns to the car screen. Parts are looks only: they do not change handling.

There are four rows: **Stripes**, **Roof**, **Rims** and **Window tint**. Free options are owned from the start. Locked options show their price in a dashed outline; tap one to buy it, and it is picked straight away. Parts stay on the car you bought them for, so each car has its own look and its own wallet.

- **Stripes:** Side stripe and None are free. Twin racing costs 40 XP with that car. Twin racing draws two stripes over the bonnet, roof, boot and spoiler of each body; the side stripe is left plain with them.
- **Roof:** Dark is free. Body costs 1 medal, Cream costs 2 medals and Black costs 40 XP. The roof colour covers the roof or top section (the fairings on the Roadster); Body leaves it in the normal body shades.
- **Rims:** Classic is free. Black costs 2 medals, Gold costs 3 medals and White costs 60 XP. Rims recolour the wheel spokes, lips and dishes only; bumpers, badges and exhausts stay chrome.
- **Window tint:** Smoke is free. Black costs 1 medal, Blue costs 2 medals and Gold costs 50 XP. Blue and Gold are mirror glass.

Stripe colour follows the paint: cream on darker paints, dark on brighter paints. A black roof makes the stripes cream and a cream roof makes them dark, so the twin stripes stand out on the roof too.

There are two wallets, shown on the Personalise screen:

- **Spare medals:** all medals won minus medals spent on parts. Buying a part spends medals from this one wallet.
- **XP with that car:** XP earned with that car minus XP spent on it. Per-car XP uses the same rules as the driver level (30 per medal, 1 per 50 points of best score, 3 per best Sprint gate, 1 per 100 m of best distance and GT Race places), counted for that car on all five courses. Saved bests only go up, so earned XP only goes up.

Car and colour unlocks still count all medals won, so spending medals on parts never closes a car or colour. The Daily challenge locks the car and colour of the day; personalise parts still apply to the car you drive.

The backup code (version 8) carries your owned parts, looks and spends, plus your Sunset Cup progress, the Autumn Valley records and your drift bests; Reset progress clears them too. Codes from before version 5 still load and start with the standard look, and codes from before version 8 start with no drift bests.

## Driver level and badges

Your driver level rises with XP from medals (30 each), best scores (1 per 50 points), best Sprint gates (3 each), GT Race places, best distances (1 per 100 m) and today's Daily best. There are nine ranks, from Rookie to Sunset Legend.

The menu bar shows level, rank and XP. Tap it to open the driver card with your stats, your Daily streak and a week row for the last seven days, your Sunset Cup rounds and best trophy, twelve badges and a medal total out of 180, such as **Gate Runner** (8 gates in one Sprint), **Forest Ranger** (set a best on Forest Road), **Tundra Trekker** (set a best on Frozen Tundra), **Autumn Explorer** (set a best on Autumn Valley), **Champion** (win a GT Race) and **Cup Champion** (win a Gold trophy in the Sunset Cup). The end card shows your level and run XP, with a **Level up!** tag at a new rank. Level and badges come from saved bests, medals and the Sunset Cup, so backup codes keep them too.

## Best results

The game saves your best results in your browser (local storage). Score run and Sprint keep bests for every car and course: a score and distance, or a gate count and distance. GT Race keeps a best place, best time and best lap per course, plus a best place for each car as its race medal. The Daily challenge keeps a best score and distance for today only, plus your Daily streak and last seven Daily results for the driver card. Drift mode keeps a best drift score and distance for each of the five drift loops. Old bests count on Sunset Hills and Desert Dusk. Backup codes from before the two new courses, before the Daily streak and before the Roadster still load; the new courses, the Daily history and the Roadster start empty. Codes from before version 5 start with the standard look, codes from before version 6 start a fresh Sunset Cup, codes from before version 7 start with empty Autumn Valley records, and codes from before version 8 start with no drift bests. The top of the screen shows bests for the current car, mode and course; the **New best!** tag shows on the end card when you beat one.

The game remembers your last mode, course, drift loop, car, colour and camera view for the next run. In Daily, the Course step shows the daily course; in Sunset Cup, it shows the course of the next round; in Drift, it shows the drift loops; your own picks are kept for other modes.

## Pause and options

- **Pause:** press ESC, press Start on a gamepad, or tap the pause button. The road, clock, rivals and weather hold still. The pause card has **Resume**, **Restart run** (same car and mode from the start line), **Garage** (asks before it ends the run and returns to the start menu) and **Options**.
- **Auto pause:** the run pauses by itself when the page goes to the back, for example on a call, a notification or an app switch. Tap **Resume** to carry on.
- **Options:** open the options panel from the **Options** button on the start menu or from the pause card. Press ESC or **Done** to close it.
  - **Reduce screen shake:** when on, camera shake on grass, crashes and barrier hits is softer. Off by default.
  - **Vibration and rumble:** when on, crashes and barrier hits vibrate a phone and rumble a gamepad.
  - **Weather grip:** when on (the default), snow and heavy rain cut tyre grip, dust cuts it a little, and a wet road makes slides start sooner. Turn it off for full grip in all weather; the weather still looks the same.
  - **Touch steering:** sets how steering works on a touch screen: **Wheel** (drag the knob behind the steering wheel, the default), **Half screen** (touch anywhere on the steering half of the screen and slide left or right; where you touch is the centre, and about a third of that half gives full lock) or **Tilt** (lean the phone left and right). With Tilt, the angle you hold the phone at when a run starts is straight ahead; tap **Tilt** again to set the angle you hold now as straight ahead. A phone browser may ask for motion access when you pick Tilt. If access is off or no sensor answers, a note says so and the wheel still steers.
  - **Left-handed layout:** swaps the touch controls: the steering wheel sits on the right and **BRAKE** and **GAS** sit on the left. In Half screen steering, the steering half moves to the right side too.
  - **Rival pace:** sets how fast the GT Race rivals drive: **Easy**, **Normal** (the default) or **Fast**. A change works on a paused race too.
  - **Sound level:** sets how loud the engine and effects are, 0% to 100%. Mute still turns all sound off, music too; raising the slider above 0% unmutes.
  - **Music:** a switch that turns the music on or off. It is on by default.
  - **Music level:** sets how loud the music is, 0% to 100%; it starts at 50%.
  - **Progress:** **Backup code** shows a code with your bests, medals, unlocks, today's Daily result, Daily streak, last seven Daily results, custom parts, spent medals and XP, Sunset Cup rounds, points and best trophy, and the drift bests; **Copy code** copies it and **Load code** restores a pasted code. **Reset progress** asks for a second tap, then clears all of it, custom parts, the Sunset Cup, drift bests, ghosts and Daily history too. Ghosts, options and mute are not in the code; level, badges and per-car XP come from bests and medals. The game reloads after a load or reset.

Options are saved in the browser (local storage) and loaded next time.

## Camera views and postcards

- **Chase:** the default view, behind and above the car.
- **Hood:** a low view from the windscreen. The car is hidden and the road fills the screen.
- **Far chase:** further back and higher, so more of the road and traffic shows.
- **Remembered view:** the game saves the view you picked last (chase by default) and uses it for the next run.
- **Postcard:** the camera button saves a PNG picture called `sunset-drive-postcard.png`. It frames the view in a cream postcard with a title and the car and run details.

## Gamepad and phone feedback

- **Gamepad:** the game reads any standard gamepad the browser reports. Controls work in the garage and while driving, so Start can begin a run from the menu or end card. While a pad holds gas or brake, the matching touch button lights up.
- **Pad hint:** a short hint lists the pad controls when a gamepad connects. It goes away after the first pad use, after nine seconds, or when the pad is unplugged.
- **Pad menu:** when no run is active, the D-pad or stick moves an orange ring between buttons in the menus and cards. A selects, Start drives or pauses, and B goes back a step or closes a panel. Locked pickers are skipped. On the **End this run?** card, Start or B keeps driving.
- **Screen stay-awake:** while a run is on the road, the game asks the browser to keep the phone screen on, so it does not lock in the middle of a run. The screen can sleep again while paused or in the garage. Browsers without a screen lock work as before.
- **Sound with a pad:** any pad press asks to start sound. Chrome allows audio from the pad alone; if a browser still blocks it until a tap or key, a note says so and the next tap or key turns sound on.
- **Phone vibration:** on a phone, a crash gives a short vibration and a bend barrier brush a lighter one. Browsers without vibration skip it; **Vibration and rumble** turns it off.
- **Gamepad rumble:** on a supported gamepad, a crash or barrier hit gives a short rumble; **Vibration and rumble** turns it off.

## Handling

- **Per-car feel:** each body has its own top speed, engine push, braking bite, steering rate, tyre grip and slide. Top speeds are about 184 km/h (Coupe), 192 km/h (GT), 176 km/h (Muscle) and 180 km/h (Roadster); the menu note under each body sums up how it drives.
- **Steering:** the wheel is analogue: a small push turns gently, full width gives full lock, and arrow keys are always full lock. The car keeps some sideways speed, so it slides a little before taking the line you ask for.
- **Grip:** the tyres grip best at low speed. They grip less at top speed, on the grass beside the road, while you brake, and in a drift.
- **Drift (Drift mode only):** pressing DRIFT above 64 km/h starts a drift: the tail kicks out toward the bend (or the way you steer) and the car body eases into the slide. The drift stays active on its own until the speed leaves the band or the wheels are straightened. In a drift the tyres grip less, the car slides toward the outside of the bend, and the throttle and brake set the pace in the 64–136 km/h band; a drift also scrubs off speed. Over 136 km/h the car spins a full 360° the way the drift started, the pedals cut out and the unbanked drift points are lost. Under 64 km/h, or after you steer into the bend and then ease the wheels back toward centre, the car straightens up and banks its points. Let go of the button and press it again to start a new drift. Drifting leaves dark tyre marks, smoke and tyre squeal. In the other modes there is no drift button, Shift and RB do nothing, and natural slides give no reward.
- **Slide:** a hard turn at speed, grass or the brake makes the car slide more. On the road, sliding tyres squeal, make smoke and leave dark tyre marks on the road. A slide also scrubs off a little speed. The wheels turn with the road on every run.
- **Ground and barriers:** the ground beside the road and the bend barriers slow the car, but they never hold it at a full stop. You can always steer back onto the road.
- **Bends:** bends push the car toward the outside. Steer into the bend and start early.

## Dusk

Every run starts in daylight and ends at night. In Score run the sun sinks toward the skyline and sets as the timer counts down; in Sprint it sinks as you drive. The sky turns from blue to gold, orange and then deep blue, and stars come out. Each course has its own colours: cool blue and green on Sunset Hills; dusty rose and amber on Desert Dusk, with flat red mesas on its skyline; misty green and blue on Forest Road, with pine ridges; cold white and blue on Frozen Tundra, with snow peaks; gold and amber on Autumn Valley, with round maple crowns. Live weather sets the haze, dims the light and adds lightning flashes.

- **Headlights:** as the light fades, your headlights come on and throw two pools of light on the road ahead. The beams point straight ahead, so on a bend they reach past the road edge. Traffic cars switch on their lights too.
- **Brake lights:** your rear lamps glow red in the dark. They glow much brighter when you brake, so your car and the cars ahead stand out.

## Weather

Each course has its own weather: rain on Sunset Hills, a dust storm on Desert Dusk, rain and low mist on Forest Road and Autumn Valley, and snow on Frozen Tundra. Weather starts a little after the run begins and builds as the sun sinks, but every run gets a new plan. It swings between lulls and squalls, the wind shifts across the road and gusts with the squalls, and road wetness rises and falls with the showers. Pause holds the weather still. Weather is random each run, Daily too.

- **Rain:** pale streaks fall around the view on Sunset Hills, Forest Road and Autumn Valley, tilting with the wind. On the rain courses, heavy squalls bring lightning: a flash lights the sky and a jagged bolt shows over the horizon. Forest Road and Autumn Valley also have a low mist before the rain gets heavy.
- **Snow:** slower, larger flakes drift sideways with the wind on Frozen Tundra, and the road picks up a light icy sheen.
- **Dust:** on Desert Dusk, pale sand streaks gust sideways and low clouds of grit roll over the road. At full strength the haze closes in about half as far as on a clear road: read each bend early and brake sooner. The road stays dry, with no glossy sheen and no tail light streaks.
- **Wet road:** in rain the road turns dark and glossy. Each traffic car leaves two red streaks behind it, your own rear lamps leave a red glow under the car, and the far road picks up the sky colour near the horizon. In a lull the road dries a little; in snow the sheen is lighter; in dust it stays dry.
- **Tyres:** the weather acts on your car. Snow cuts tyre grip the most, heavy rain cuts some, and dust cuts a little, so bends and quick steering slide more. Wet road feeds a slide: it starts sooner and lasts longer. The **Weather grip** option in Options turns these tyre effects off and keeps the weather as looks only.
- **Lights:** headlights and brake lights come on as the sun sinks. Headlight pools glow brighter in rain and dust and softer on snow, and traffic cars switch their lights on too.

## Pixel art

The ground and road use small pixel-art tiles with nearest-neighbour filtering, so the pixels stay sharp. Sunset Hills uses a grass tile with tufts and blades; Desert Dusk uses a sand tile with soft patches, wind ripples, pebbles and grains; Forest Road uses a dark mossy forest floor with needles and leaves; Frozen Tundra uses a pale snow tile with blue shadows and icy patches; Autumn Valley uses dry gold grass strewn with red, orange and gold leaves. The tarmac tile adds grain. Dusk shade applies on top on all five courses; live wetness darkens the road in rain and adds the sky sheen. The trees, bushes, cacti, rocks, scrub and signs are 2D sprites.

The car bodies are 3D models with pixel-art paint: each body colour is a palette texture in shade bands with checker steps, drawn with nearest-neighbour filtering. Your car, the traffic cars and the three GT Race rivals all use it. The glass, chrome, rims, rubber and lamps keep their smooth 3D materials. The ghost car uses one pale flat colour.

## Roadside
The roadside has 2D pixel-art scenery. On Sunset Hills, round trees, pines and low bushes stand up to three rows deep. On Desert Dusk, saguaro cacti, warm boulders and dry scrub sit on the sand and farther out. Forest Road adds dense pines, log piles, stumps and ferns; Frozen Tundra adds snow-capped rocks, dwarf trees and marker posts; Autumn Valley adds red and gold maples, hay bales and pumpkins. The straights have road signs: a **SUNSET DRIVE** route sign and **60** speed signs. Each bend has a yellow warning sign before it, red and white barriers on the outside of the turn, and chevron boards that point the way through it. Yellow T and crossroads signs warn of each junction, and plants and props are kept clear of the side roads. The bend barriers stop the car and slow it when hit. The signs, trees and bushes do not block the car.

## Sound

The game makes its own sounds with the Web Audio API; there are no sound files. Cards and screens give soft blips; the count ticks 3, 2, 1, GO!!.

- **Engine start:** a short starter crank and a low rev when a run begins, in the note of the chosen car.
- **Engine:** a low note that rises in pitch with speed. The GT note is higher and smoother; the Muscle is lower and deeper, and the Roadster is light and bright.
- **Tyre squeal:** a hiss that rises when the car slides on the road.
- **Overtake:** a short, soft whoosh as a traffic car goes by.
- **Near miss:** a longer, brighter whoosh.
- **Crash:** a thump and a crunch. A barrier hit is a lighter bump.
- **Checkpoint gate:** a bright two-note blip when a Sprint gate adds time.
- **Goal:** a rising chime when you reach 1,000 points, and a tone when the timer runs out.
- **Music:** three synthwave loops with kick, snare, hi-hat, bass, arpeggio and pad, plus a lead line on the faster and slower loops. **Cruise** (96 BPM, A minor) plays in the garage, on Sunset Hills, Forest Road and Autumn Valley, and in Free drive. **Drive** (124 BPM, E minor) plays in Sprint, GT Race and Drift, and on Desert Dusk (and Desert Dusk Drift) in the other modes. **Midnight** (84 BPM, D minor) plays on Frozen Tundra, and on every road once night falls (at dusk 0.58 of the run). A new loop starts on the next bar line, so it never cuts into the middle of a beat. In the garage the loop follows the race type and course picked in the menu. The Music switch and Music level apply to all three.

Sound starts on the first tap or key press. M or the speaker button mutes; **Sound level**, **Music** and **Music level** set the mix and are saved.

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

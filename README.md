# Sunset Drive

A small 3D browser racing game. Plain JavaScript, Three.js and Vite.

Drive along a sunset road with bends and hills. Pick a car type and colour at the start menu, then use the keyboard or the touch buttons. The brake lights glow when you brake. Slow traffic shares the road: overtake it, pass close for near-miss points, and try not to crash. Each run lasts 90 seconds: the sun drops as you drive, from day into night. Rain starts partway through the run, and the wet road picks up the glow of the headlights and tail lights. Score 1,000 points before the timer runs out.

## Play

Open **https://wilfwyatt.github.io/sunset-drive/**

It works on desktop and on a phone.

## Controls

- **Gas:** hold ↑ or W (or SPACE). Touch: **GAS**.
- **Steer:** ← and → (or A and D). Touch: arrow buttons.
- **Brake:** ↓ or S. Touch: **BRAKE**.
- **Start:** click **Start drive** or press ENTER.
- **Drive again:** press ENTER on the end card, or click **Drive again**.
- **Mute:** press M, or tap the speaker button. Sound stays off until you turn it back on.

## Cars

There are three bodies: **Coupe**, **GT** and **Muscle**. Each one comes in seven colours. Every car is a 2D pixel-art sprite drawn from behind, in the same style as the trees and signs. The body you pick in the start menu is the sprite you drive.

## Traffic and score

Slow cars, vans and pickups drive in all three lanes. They are slower than you, so weave past them.

- **Overtake:** +50 points.
- **Near miss:** +250 points. Pass close to a car without touching it.
- **Crash:** you lose most of your speed. The view shakes, the screen flashes red, and the car wobbles. You get no points for that car until it pulls ahead and you pass it again.

## Run goal

Each run lasts 90 seconds. Score 1,000 points before the timer runs out.

- The timer counts down at the top of the screen. It turns red in the last 10 seconds.
- The goal bar fills as your score gets closer to 1,000 points. When you reach the goal, the bar turns green and a toast says **Goal reached!** Keep driving to add more points until the timer runs out.
- When time runs out, the end card shows the result, your score, your distance, and your best results. Choose **Drive again** or **Change car**.

## Best score and distance

The game saves your best score and your best distance in your browser (local storage). The top of the screen shows them next to the timer. A new run starts from your saved bests, and the **New best!** tag shows on the end card when you beat one.

## Handling

- **Steering:** the car turns the way you press. It keeps some of its sideways speed, so it slides a little before it takes the line you ask for.
- **Grip:** the tyres grip best at low speed. They grip less at top speed, on the grass beside the road, and while you brake.
- **Slide:** a hard turn at speed, grass or the brake makes the car slide more. On the road, the rear tyres squeal and make smoke. A slide also scrubs off a little speed.
- **Bends:** bends push the car toward the outside. Steer into the bend and start early.

## Dusk

The run starts in daylight and ends at night. The sun sinks toward the hills and sets as the timer counts down. The sky turns from blue to gold, orange and then deep blue, the hills and trees darken, and stars come out.

- **Headlights:** as the light fades, your headlights come on and throw two pools of light on the road ahead. The beams point straight ahead, so on a bend they stay straight and reach across the edge of the road. Traffic cars switch on their lights too.
- **Brake lights:** your rear lamps glow red in the dark. They glow much brighter when you brake, so your car and the cars ahead stand out.

## Rain and the wet road

Rain starts a little after the run begins and gets heavier as the sun sinks. The sky stays the same, but the light drops, the haze closes in, and the road turns dark and glossy.

- **Rain:** pale streaks of water fall around the view for the rest of the run.
- **Headlights:** the light pools in front of your car and the traffic cars shine brighter on the wet road.
- **Tail lights:** each traffic car leaves two red streaks on the wet road behind it. A streak dims with the haze as the car drives away. Your own rear lamps leave a red glow on the road under the car, and it grows much stronger when you brake.
- **Sky sheen:** the far road picks up the colour of the sky near the horizon, so the wet tarmac shines as it fades into the haze.

## Pixel art

The grass and the road are drawn from small pixel-art tiles. Each texel is a hard block of colour, drawn with nearest-neighbour filtering, so the pixels stay sharp. The grass tile holds tufts and blades of grass. The tarmac tile adds grain to the road surface. The dusk shade, the darker wet road and the sky sheen all apply on top of the tiles. The trees, bushes and signs are 2D pixel-art sprites.

Your car and the traffic cars are 2D pixel-art sprites too, with hard pixels, dark outlines and banded shades like the trees. Each body has its own sprite: three for your car and three for traffic (hatch, van and pickup). Your car comes in the seven paint colours, and traffic cars use their own set of seven colours. A separate lamp layer sits on the car sprites, so the tail lamps, brake lamps and their glow still brighten with the night and the brake pedal, and the wet-road glow still lies under the cars. Like the trees, the cars take the dusk shade and the haze.

## Roadside
The sides of the road are filled with 2D pixel-art trees, pines and low bushes, up to three rows deep. The straights have road signs: a **SUNSET DRIVE** route sign and **60** speed signs. Each bend has a yellow warning sign before it, red and white barriers on the outside of the turn, and chevron boards that point the way through it. The bend barriers stop the car: it cannot drive through them, and it drops speed when it hits one. The signs, trees and bushes do not block the car.

## Sound

The game makes its own sounds in your browser with the Web Audio API. There are no sound files.

- **Engine:** a low note that rises in pitch with your speed.
- **Tyre squeal:** a hiss that rises when the car slides on the road.
- **Overtake:** a short, soft whoosh as a traffic car goes by.
- **Near miss:** a longer, brighter whoosh.
- **Crash:** a thump and a crunch. A barrier hit is a lighter bump.
- **Goal:** a rising chime when you reach 1,000 points, and a tone when the timer runs out.

The browser starts sound after your first tap, click or key press. Use the speaker button or the M key to mute and unmute. The game remembers the setting.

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

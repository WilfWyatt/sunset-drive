# Sunset Drive

A small 3D browser racing game. Plain JavaScript, Three.js and Vite.

Drive along a sunset road with bends and hills. Pick a car type and colour at the start menu, then use the keyboard or the touch buttons. The brake lights glow when you brake.

## Play

Open **https://wilfwyatt.github.io/sunset-drive/**

It works on desktop and on a phone.

## Controls

- **Gas:** hold ↑ or W (or SPACE). Touch: **GAS**.
- **Steer:** ← and → (or A and D). Touch: arrow buttons.
- **Brake:** ↓ or S. Touch: **BRAKE**.
- **Start:** click **Start drive** or press ENTER.

## Cars

There are three bodies: **Coupe**, **GT** and **Muscle**. Each one comes in seven colours.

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

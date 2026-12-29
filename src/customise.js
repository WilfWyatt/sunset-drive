import { CAR_TYPES } from './car.js';
import { garageRecords, totalMedals } from './medals.js';
import { xpForCar } from './carxp.js';

/* ------------------------------------------------------------------ */
/*  Car customisation: parts, looks and the two wallets                */
/* ------------------------------------------------------------------ */

// Four slots. Each item is free (owned from the start), or costs spare
// medals or XP earned with that car. Parts stay on the car you bought
// them for. The look is saved in browser storage and in the backup code.
export const STYLE_KEY = 'sunset-drive-style-v1';

export const CUSTOM_SLOTS = [
  {
    id: 'stripes',
    name: 'Stripes',
    items: [
      { id: 'side', name: 'Side stripe', note: 'One stripe along each side.', pay: '', cost: 0 },
      { id: 'none', name: 'None', note: 'Plain body, no stripe.', pay: '', cost: 0 },
      { id: 'twin', name: 'Twin racing', note: 'Two stripes over the bonnet, roof and boot.', pay: 'xp', cost: 40 },
    ],
  },
  {
    id: 'roof',
    name: 'Roof',
    items: [
      { id: 'dark', name: 'Dark', note: 'A dark two-tone roof.', pay: '', cost: 0 },
      { id: 'body', name: 'Body', note: 'The roof in the body colour.', pay: 'medal', cost: 1 },
      { id: 'cream', name: 'Cream', note: 'A cream roof.', pay: 'medal', cost: 2 },
      { id: 'black', name: 'Black', note: 'A gloss black roof.', pay: 'xp', cost: 40 },
    ],
  },
  {
    id: 'rims',
    name: 'Rims',
    items: [
      { id: 'stock', name: 'Classic', note: 'The factory rims.', pay: '', cost: 0 },
      { id: 'black', name: 'Black', note: 'Dark rims with a soft sheen.', pay: 'medal', cost: 2 },
      { id: 'gold', name: 'Gold', note: 'Gold rims.', pay: 'medal', cost: 3 },
      { id: 'white', name: 'White', note: 'White rims.', pay: 'xp', cost: 60 },
    ],
  },
  {
    id: 'tint',
    name: 'Window tint',
    items: [
      { id: 'smoke', name: 'Smoke', note: 'Smoked glass.', pay: '', cost: 0 },
      { id: 'dark', name: 'Black', note: 'Deep black glass.', pay: 'medal', cost: 1 },
      { id: 'blue', name: 'Blue', note: 'Blue mirror glass.', pay: 'medal', cost: 2 },
      { id: 'gold', name: 'Gold', note: 'Gold mirror glass.', pay: 'xp', cost: 50 },
    ],
  },
];

export const DEFAULT_LOOK = { stripes: 'side', roof: 'dark', rims: 'stock', tint: 'smoke' };

// Every item that costs something, in catalog order. The backup code uses
// this order for its owned-part bit mask, so keep the order fixed.
const PAID = [];
for (const slot of CUSTOM_SLOTS) {
  for (const item of slot.items) {
    if (item.cost > 0) PAID.push({ slot: slot.id, item: item.id });
  }
}

function whole(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function slotById(id) {
  return CUSTOM_SLOTS.find((s) => s.id === id) || null;
}

export function itemById(slotId, itemId) {
  const slot = slotById(slotId);
  return slot ? slot.items.find((it) => it.id === itemId) || null : null;
}

// Key for one owned part, for example 'roof:cream'.
export function partKey(slotId, itemId) {
  return slotId + ':' + itemId;
}

export function carName(id) {
  return (CAR_TYPES.find((t) => t.id === id) || CAR_TYPES[0]).name;
}

export function totalItems() {
  let n = 0;
  for (const slot of CUSTOM_SLOTS) n += slot.items.length;
  return n;
}

function emptyStyle() {
  const cars = {};
  for (const t of CAR_TYPES) cars[t.id] = { xp: 0, own: [], look: { ...DEFAULT_LOOK } };
  return { medals: 0, cars };
}

function cleanLook(raw, own) {
  const look = { ...DEFAULT_LOOK };
  for (const slot of CUSTOM_SLOTS) {
    const id = raw && typeof raw === 'object' ? raw[slot.id] : null;
    const item = slot.items.find((it) => it.id === id);
    if (item && (item.cost === 0 || own.includes(partKey(slot.id, item.id)))) look[slot.id] = item.id;
  }
  return look;
}

// Keep only known cars, owned parts and looks the player owns.
function sanitise(raw) {
  const state = emptyStyle();
  if (!raw || typeof raw !== 'object') return state;
  state.medals = whole(raw.medals);
  for (const t of CAR_TYPES) {
    const src = raw.cars && typeof raw.cars === 'object' ? raw.cars[t.id] : null;
    if (!src || typeof src !== 'object') continue;
    const car = state.cars[t.id];
    car.xp = whole(src.xp);
    if (Array.isArray(src.own)) {
      for (const key of src.own) {
        if (typeof key !== 'string' || car.own.includes(key)) continue;
        const cut = key.indexOf(':');
        if (cut < 0) continue;
        const item = itemById(key.slice(0, cut), key.slice(cut + 1));
        if (item && item.cost > 0) car.own.push(key);
      }
    }
    car.look = cleanLook(src.look, car.own);
  }
  return state;
}

// The saved parts, spends and looks for every car.
export function readStyle() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(STYLE_KEY) || 'null');
  } catch {
    raw = null;
  }
  return sanitise(raw);
}

export function writeStyle(state) {
  const clean = sanitise(state);
  try {
    localStorage.setItem(STYLE_KEY, JSON.stringify(clean));
  } catch {
    /* Storage is blocked or full. The game still works without it. */
  }
  return clean;
}

export function clearStyle() {
  try {
    localStorage.removeItem(STYLE_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

// The look the 3D car should wear.
export function lookFor(type) {
  const state = readStyle();
  const car = state.cars[type];
  return car ? { ...car.look } : { ...DEFAULT_LOOK };
}

// Wallets for one car: spare medals in total, plus XP earned and left
// with this car.
export function walletFor(type, state) {
  const saved = state || readStyle();
  const garage = garageRecords();
  const car = saved.cars[type] || { xp: 0 };
  const medalsWon = totalMedals(garage);
  const xpWon = xpForCar(type, garage);
  return {
    medalsWon,
    medalsLeft: Math.max(0, medalsWon - saved.medals),
    xpWon,
    xpLeft: Math.max(0, xpWon - car.xp),
  };
}

// Buy a part for a car, or pick it if it is already owned. Returns
// { ok, bought, item, slot, reason }. A failed buy gives a short reason
// to show the player.
export function choosePart(type, slotId, itemId) {
  const slot = slotById(slotId);
  const item = itemById(slotId, itemId);
  if (!slot || !item || !CAR_TYPES.some((t) => t.id === type)) {
    return { ok: false, bought: false, item, slot, reason: 'That part is not there.' };
  }
  const state = readStyle();
  const car = state.cars[type];
  const key = partKey(slotId, itemId);
  const res = { ok: true, bought: false, item, slot, reason: '' };
  if (item.cost > 0 && !car.own.includes(key)) {
    const w = walletFor(type, state);
    const label = `${item.name} (${slot.name.toLowerCase()})`;
    if (item.pay === 'medal') {
      if (w.medalsLeft < item.cost) {
        return {
          ok: false,
          bought: false,
          item,
          slot,
          reason: `${label} costs ${item.cost} spare ${item.cost === 1 ? 'medal' : 'medals'}. You have ${w.medalsLeft}.`,
        };
      }
      state.medals += item.cost;
    } else {
      if (w.xpLeft < item.cost) {
        return {
          ok: false,
          bought: false,
          item,
          slot,
          reason: `${label} costs ${item.cost} ${carName(type)} XP. You have ${w.xpLeft}.`,
        };
      }
      car.xp += item.cost;
    }
    car.own.push(key);
    res.bought = true;
  }
  car.look[slotId] = itemId;
  writeStyle(state);
  return res;
}

// Pack and unpack the parts for the backup code. Looks use three bits per
// slot (up to eight items in a slot); owned parts use one bit per paid
// item in catalog order.
export function packCustom(state) {
  const saved = sanitise(state);
  const cars = {};
  for (const t of CAR_TYPES) {
    const car = saved.cars[t.id];
    let own = 0;
    PAID.forEach((p, bit) => {
      if (car.own.includes(partKey(p.slot, p.item))) own |= 1 << bit;
    });
    let look = 0;
    CUSTOM_SLOTS.forEach((slot, n) => {
      const idx = Math.max(0, slot.items.findIndex((it) => it.id === car.look[slot.id]));
      look |= idx << (n * 3);
    });
    cars[t.id] = { own, look, xp: car.xp };
  }
  return { medals: saved.medals, cars };
}

export function unpackCustom(packed) {
  const state = emptyStyle();
  if (!packed || typeof packed !== 'object') return state;
  state.medals = whole(packed.medals);
  for (const t of CAR_TYPES) {
    const src = packed.cars && typeof packed.cars === 'object' ? packed.cars[t.id] : null;
    if (!src || typeof src !== 'object') continue;
    const car = state.cars[t.id];
    const own = whole(src.own);
    PAID.forEach((q, bit) => {
      if ((own >> bit) & 1) car.own.push(partKey(q.slot, q.item));
    });
    const look = whole(src.look);
    CUSTOM_SLOTS.forEach((slot, n) => {
      const idx = (look >> (n * 3)) & 7;
      const item = slot.items[idx];
      if (item && (item.cost === 0 || car.own.includes(partKey(slot.id, item.id)))) car.look[slot.id] = item.id;
    });
    car.xp = whole(src.xp);
  }
  return state;
}

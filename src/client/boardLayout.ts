import { doorstepOf, mod, toAbsolute, trackLength, type PegPos } from '../game/board';

// Everything is drawn in a square SVG viewBox of SIZE x SIZE.
// Use: <svg viewBox={`0 0 ${SIZE} ${SIZE}`}>
export const SIZE = 1000;
const CENTER = { x: SIZE / 2, y: SIZE / 2 };

export type Point = { x: number; y: number };

// ---------------------------------------------------------------------------
// Shape of one player's 15 track spaces, in the order pegs travel
// (counting from that player's doorstep):
//
//   0        doorstep, middle of the arm's tip
//   1        tip corner on the far side of the doorstep
//   2-5      down that side of the arm, toward the center
//   6-9      the curved connector between this arm and the next one
//   10-13    up the near side of the next player's arm
//   14       that arm's tip corner = the next player's home entry
//
// So each arm is 5 spaces per side (corner included) with 3 across the tip,
// and 4 spaces between arms. The home lane runs down the middle of the arm.
// ---------------------------------------------------------------------------
const ARM_SIDE = 5; // spaces along each side of an arm, tip corner included
const CONNECTOR = 4; // spaces between neighbouring arms
const RESERVE_GAP = 1.8; // how far past the tip the reserve row sits, in spaces
const MARGIN = 0.6; // padding around the outside, in spaces

const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });
const scale = (a: Point, k: number): Point => ({ x: a.x * k, y: a.y * k });
const polar = (r: number, angle: number): Point => ({
  x: CENTER.x + r * Math.cos(angle),
  y: CENTER.y + r * Math.sin(angle),
});

// Direction player p's arm points. Angles grow clockwise on screen
// (SVG y points down), so increasing board spaces move clockwise.
// Player 0's arm points to the bottom-left.
function armAngle(p: number, n: number): number {
  return Math.PI / 2 + Math.PI / n + (p * 2 * Math.PI) / n;
}
const armDir = (p: number, n: number): Point => ({
  x: Math.cos(armAngle(p, n)),
  y: Math.sin(armAngle(p, n)),
});
// Perpendicular to the arm, pointing clockwise (the way pegs cross the tip).
const armSide = (p: number, n: number): Point => ({
  x: -Math.sin(armAngle(p, n)),
  y: Math.cos(armAngle(p, n)),
});

type Dimensions = { step: number; inner: number; outer: number };
const dimsCache = new Map<number, Dimensions>();

// Works out the space size and arm radii so that the connector spaces are
// spaced the same as the arm spaces, then scales everything to fit SIZE.
function dims(n: number): Dimensions {
  const cached = dimsCache.get(n);
  if (cached) return cached;

  // Measured in units of one space. Find the inner radius k where the arc
  // between two arms holds CONNECTOR spaces at spacing 1.
  const arcGaps = CONNECTOR + 1;
  const arcAt = (k: number) => Math.hypot(k, 1) * ((2 * Math.PI) / n - 2 * Math.atan(1 / k));
  let lo = 1;
  let hi = 50;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (arcAt(mid) < arcGaps) lo = mid;
    else hi = mid;
  }
  const innerUnits = lo;
  const outerUnits = innerUnits + (ARM_SIDE - 1);
  const extentUnits = outerUnits + RESERVE_GAP + MARGIN + 0.5;

  const step = SIZE / 2 / extentUnits;
  const result = { step, inner: innerUnits * step, outer: outerUnits * step };
  dimsCache.set(n, result);
  return result;
}

/** Distance between neighbouring spaces. */
export const spacing = (n: number) => dims(n).step;

/** Suggested radius for space and peg circles. */
export const spaceRadius = (n: number) => dims(n).step * 0.36;

// Position of a point on player p's arm: `along` is distance from the center
// along the arm, `across` is sideways offset (positive = clockwise side).
function onArm(p: number, n: number, along: number, across: number): Point {
  return add(add(CENTER, scale(armDir(p, n), along)), scale(armSide(p, n), across));
}

// Space i (0-14) of the stretch that starts at player p's doorstep.
function localXY(p: number, i: number, n: number): Point {
  const { step, inner, outer } = dims(n);
  const next = (p + 1) % n;

  if (i === 0) return onArm(p, n, outer, 0); // doorstep
  if (i <= ARM_SIDE) {
    // far tip corner, then down the clockwise side of this arm
    return onArm(p, n, outer - (i - 1) * step, step);
  }
  if (i <= ARM_SIDE + CONNECTOR) {
    // curved connector between this arm and the next
    const k = i - ARM_SIDE; // 1..CONNECTOR
    const offset = Math.atan(step / inner);
    const start = armAngle(p, n) + offset;
    const end = armAngle(p, n) + (2 * Math.PI) / n - offset; // next arm, no wrap-around
    const r = Math.hypot(inner, step);
    return polar(r, start + ((end - start) * k) / (CONNECTOR + 1));
  }
  // up the counter-clockwise side of the next arm, ending at its tip corner
  const k = i - ARM_SIDE - CONNECTOR; // 1..ARM_SIDE
  return onArm(next, n, inner + (k - 1) * step, -step);
}

/** Screen position of an absolute track space (0 .. trackLength - 1). */
export function spaceXY(abs: number, n: number): Point {
  const per = trackLength(n) / n;
  const shifted = mod(abs + 1, trackLength(n));
  const p = Math.floor(shifted / per);
  return localXY(p, shifted - doorstepOf(p), n);
}

/** Screen position of a player's doorstep, for drawing the colored marker. */
export const doorstepXY = (player: number, n: number): Point => spaceXY(doorstepOf(player), n);

/** Screen position of a player's home slot (0 = nearest the tip). */
export function homeXY(player: number, slot: number, n: number): Point {
  const { step, outer } = dims(n);
  return onArm(player, n, outer - (slot + 1) * step, 0);
}

/** Screen position of reserve spot `index` (0-4), just past the arm's tip. */
export function reserveXY(player: number, index: number, n: number): Point {
  const { step, outer } = dims(n);
  return onArm(player, n, outer + RESERVE_GAP * step, (index - 2) * step);
}

/**
 * Screen position of any peg. Reserve pegs use their peg index so each one
 * has its own spot instead of stacking.
 */
export function pegXY(player: number, pegIndex: number, pos: PegPos, n: number): Point {
  switch (pos.zone) {
    case 'track':
      return spaceXY(toAbsolute(player, pos.progress, n), n);
    case 'home':
      return homeXY(player, pos.slot, n);
    case 'reserve':
      return reserveXY(player, pegIndex, n);
  }
}

const TEAM_COLORS = [
  ['#2123CC', '#640C90'],
  ['#FF4130', '#FF4885'],
  ['#141414', '#E0E0E0'],
];

export function playerColor(player: number, n: number): string {
  const team = player % (n / 2);
  const shade = player < n / 2 ? 0 : 1;
  return TEAM_COLORS[team][shade];
}

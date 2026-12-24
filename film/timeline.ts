/** Where each part of the film starts, as a share of the scroll distance. Shared by the 3D scene and the text over it. */
export const at = {
  hero: 0.05,
  roasted: 0.36,
  swarm: 0.41,
  grind: 0.46,
  ground: 0.55,
  pour: 0.61,
  poured: 0.76,
  dive: 0.805,
  taste: 0.83,
  tasted: 0.885,
  serve: 0.95,
};
const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** Scrolling is the fire: the further down, the hotter the bean. */
export const heatAt = (p: number) =>
  clamp((p - at.hero) / (at.roasted - 0.015 - at.hero));

/** Degrees shown while roasting. Rounded guide values for a drum roaster, not a measurement. */
const curve = [
  [0, 25],
  [0.25, 150],
  [0.52, 196],
  [0.7, 212],
  [0.84, 222],
  [1, 235],
];
export function degrees(heat: number) {
  const i = Math.max(1, curve.findIndex(([h]) => heat <= h)),
    [a, x] = curve[i - 1],
    [b, y] = curve[i];
  return Math.round(x + (y - x) * clamp((heat - a) / (b - a)));
}
/** The bean can be stopped once it has cracked. Before that it is not coffee yet. */
export const crack = 0.52;
/** A heat well inside each roast level, for choosing one with a tap. */
export const targets = [0.6, 0.77, 0.95];
/** Scroll position where the fire reaches this heat. */
export const placeOf = (heat: number) =>
  at.hero + heat * (at.roasted - 0.015 - at.hero);
/** Where a heat sits on the gauge, which gives raw, light, medium and dark a quarter each. */
export function onGauge(heat: number) {
  const stops = [0, crack, 0.68, 0.86, 1],
    i = Math.min(3, Math.max(0, stops.findIndex((s) => heat < s) - 1)),
    j = heat >= 1 ? 3 : i;
  return (j + clamp((heat - stops[j]) / (stops[j + 1] - stops[j]))) / 4;
}
/** 0 light, 1 medium, 2 dark, matching `roast` in domain.ts. */
export const levelOf = (heat: number) => (heat < 0.68 ? 0 : heat < 0.86 ? 1 : 2);

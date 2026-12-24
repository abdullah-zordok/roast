import { available, beans } from "../domain";
import { crack, levelOf } from "./timeline";

const edges = [crack, 0.68, 0.86, 1.001];
/** In-stock coffees of one roast level, lightest body first. */
export const ofLevel = (level: number) =>
  beans
    .map((b, id) => ({ b, id }))
    .filter(({ b, id }) => b.roast === level && available(id, 250))
    .sort((x, y) => x.b.body - y.b.body || x.id - y.id)
    .map(({ id }) => id);
/** Every few degrees lead to a different coffee, always one the shop really roasts to that level. */
export function coffeeFor(heat: number) {
  const level = levelOf(heat),
    ids = ofLevel(level),
    share = (heat - edges[level]) / (edges[level + 1] - edges[level]);
  return ids[Math.min(ids.length - 1, Math.max(0, Math.floor(share * ids.length)))];
}

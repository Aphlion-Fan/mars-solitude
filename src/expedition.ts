import { act, check, known, sites, type Site, type WorldState } from "./world";

export type Trip = { stops: Site[]; arrival: WorldState };
// Six locations at most. Simulate each leg because a storm can start or end in transit.
export function journeys(from: WorldState, to: Site): Trip[] {
  if (!known(from, to) || from.site === to) return [];
  const paths: Trip[] = [];
  function walk(s: WorldState, seen: Site[]) {
    if (s.site === to) {
      paths.push({ stops: seen.slice(1), arrival: s });
      return;
    }
    for (const k of Object.keys(sites) as Site[]) {
      if (seen.includes(k) || check(s, "@" + k)) continue;
      const next = act(s, "@" + k);
      if (next.end !== "C") walk(next, [...seen, k]);
    }
  }
  walk(from, [from.site]);
  return paths.sort(
    (a, b) =>
      a.arrival.time - b.arrival.time || a.stops.length - b.stops.length,
  );
}

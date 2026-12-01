// The Riddling Snow Owl: riddle pool (from the design's Puzzles board) and the
// pure selection logic. No DOM here, so it can be unit tested.

export interface Riddle {
  id: string;
  q: string;
  /** The right answer. */
  a: string;
  /** Two decoys. */
  d: [string, string];
}

export const RIDDLES: Riddle[] = [
  { id: 'RD-01', q: 'The more of me you fix, the more of me appear.', a: 'Bugs', d: ['Cookies', 'Reindeer'] },
  { id: 'RD-02', q: 'Hung by the fireplace, empty all year, stuffed for one night.', a: 'A stocking', d: ['A snow boot', 'A mailbag'] },
  { id: 'RD-03', q: 'I am the page everyone finds and nobody wants.', a: '404', d: ['200', '418'] },
  { id: 'RD-04', q: 'I have needles but never sew, and I lose them all by January.', a: 'A Christmas tree', d: ['A hedgehog', 'A tailor'] },
  { id: 'RD-05', q: 'Written in capitals, clicked once, regretted forever.', a: 'A phishing link', d: ['A sleigh bell', 'A gift tag'] },
  { id: 'RD-06', q: 'Three balls of snow and a carrot, and still I never smile.', a: 'A snowman', d: ['A yeti', 'An igloo'] },
  { id: 'RD-07', q: 'I get older every time you ignore me, and one day I break the build.', a: 'An outdated module', d: ['A fruitcake', 'A reindeer'] },
  { id: 'RD-08', q: 'I pull a sleigh and I am named after a space rock.', a: 'Comet', d: ['Blitzen', 'Dasher'] },
  { id: 'RD-09', q: 'Websites ask for me; Santa eats me.', a: 'A cookie', d: ['A cache', 'A carrot'] },
  { id: 'RD-10', q: 'I keep the bad stuff out, but I am not a chimney guard.', a: 'A firewall', d: ['A fence', 'A scarf'] },
  { id: 'RD-11', q: 'What falls all winter but never gets hurt?', a: 'Snow', d: ['Santa', 'A server'] },
  { id: 'RD-12', q: 'I travel around the world but stay in one corner.', a: 'A stamp', d: ['A sleigh', 'A satellite'] }
];

export type Rng = () => number;

/**
 * Draw a riddle that has not been asked yet in this run and mark it used.
 * If the whole pool has been used (lots of wrong answers), start over,
 * still avoiding the riddle that was just asked.
 */
export function drawRiddle(used: Set<string>, rng: Rng = Math.random, pool: Riddle[] = RIDDLES, last?: string): Riddle {
  let fresh = pool.filter(r => !used.has(r.id));
  if (!fresh.length) {
    used.clear();
    fresh = pool.filter(r => r.id !== last);
    if (!fresh.length) fresh = pool;
  }
  const r = fresh[Math.min(fresh.length - 1, Math.floor(rng() * fresh.length))];
  used.add(r.id);
  return r;
}

/** The three answers in a fresh random order (Fisher-Yates). */
export function shuffledAnswers(r: Riddle, rng: Rng = Math.random): string[] {
  const out = [r.a, ...r.d];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Split n bridge tiles into three planks (left to right) as evenly as
 * possible, e.g. 6 -> [2,2,2], 7 -> [3,2,2]. Returns index ranges [start, end).
 */
export function planks(n: number, parts = 3): [number, number][] {
  const out: [number, number][] = [];
  let start = 0;
  for (let i = 0; i < parts; i++) {
    const size = Math.floor(n / parts) + (i < n % parts ? 1 : 0);
    out.push([start, start + size]);
    start += size;
  }
  return out;
}

export function fixture() {
  const r = { id: 0, tool: 0, dose: 20, ratio: 16 };
  const line = { ...r, weight: 250, qty: 1, grind: 1 };
  const stamp = 1700000000000;
  return {
    version: 1,
    en: true,
    r,
    invoice: "demo",
    lines: [{ ...line, qty: 2 }],
    receipt: [line],
    order: { kit: null, loose: [] },
    lastOrder: { kit: null, loose: [] },
    box: null,
    lastBox: null,
    bags: [
      {
        uid: "pouch1",
        source: "demo-0-0",
        opened: "2023-11-10",
        weight: 250,
        initial: 250,
        grind: 1,
        recipe: { ...r },
        uses: [{ stamp, grams: 20, at: stamp + 180000, undo: 0 }],
      },
    ],
    book: [
      { stamp, r: { ...r }, score: 4, notes: "Peach", readings: { 1: 150.7 } },
    ],
    favorites: [{ key: "f1", name: "V60", r: { ...r } }],
    session: null,
    slots: [],
  };
}

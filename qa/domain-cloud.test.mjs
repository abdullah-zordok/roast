import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
import { project } from "../server/domain.ts";
test("catalog totals and idempotent consumption", () => {
  const { state, tables } = project(fixture(), null);
  assert.equal(tables.carts[0].total, 14200);
  assert.equal(tables.orders[0].total, 8000);
  assert.equal(tables.stock[0].remaining, 230);
  assert.equal(tables.brew_sessions[0].water, 320);
  assert.deepEqual(project(fixture(), state).tables, tables);
  const undo = fixture();
  undo.bags[0].uses[0].undo = 1700000200000;
  assert.equal(project(undo, state).tables.stock[0].remaining, 250);
  assert.throws(() => project(state, undo));
});
test("reject forged purchases, invalid readings and duplicate deductions", () => {
  for (const mutate of [
    (x) => (x.lines[0].qty = 0),
    (x) => (x.lines[0].qty = 100),
    (x) => (x.lines[0].weight = 1000),
    (x) => (x.lines[0].price = 1),
    (x) => x.lines.push(x.lines[0]),
    (x) => (x.bags[0].initial = 10),
    (x) => (x.bags[0].uses[0].grams = 21),
    (x) => x.book.push(x.book[0]),
    (x) => (x.book[0].readings[2] = 120),
    (x) => x.bags.push({ ...x.bags[0], uid: "pouch2", source: "" }),
    (x) => (x.order.loose = [0, 0]),
    (x) => (x.box = { ids: [1, 1, 2], weight: 100 }),
    (x) => (x.r.ratio = 22),
    (x) => (x.clock = {}),
  ]) {
    const x = fixture();
    mutate(x);
    assert.throws(() => project(x, null), String(mutate));
  }
});
test("journal deletion retains independent usage history", () => {
  const x = fixture();
  x.book = [];
  assert.equal(project(x, fixture()).tables.stock[0].remaining, 230);
  x.bags[0].uses = [];
  assert.throws(() => project(x, fixture()));
});

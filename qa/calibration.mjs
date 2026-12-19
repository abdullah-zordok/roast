import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
import { stock, changeOne, finishTrial } from "../calibration.ts";
import { balance, reverse, today } from "../shelf.ts";
import { compareReadings } from "../readingComparison.ts";
import { shift } from "../week.ts";
const { r, bags, book } = fixture(),
  b = bags[0];
const trial = {
  base: book[0],
  grind: 1,
  uid: b.uid,
  stamp: 1710000000000,
  factor: "dose",
};
test("single factor, 250 minus 20,18,21 once then undo", () => {
  const duplicate = changeOne(r, "repeat", 0);
  assert.deepEqual(duplicate, r);
  assert.equal(balance(b), 230);
  const a = finishTrial(bags, [], trial, changeOne(r, "dose", 18), trial.stamp);
  assert.equal(balance(a[0]), 212);
  const x = { ...trial, stamp: trial.stamp + 1000 },
    recipe = changeOne(r, "dose", 21);
  const list = finishTrial(a, [], x, recipe, x.stamp);
  assert.equal(balance(finishTrial(list, [], x, recipe, x.stamp)[0]), 191);
  const undone = reverse(list, b.uid, x.stamp, x.stamp + 1);
  assert.equal(
    balance(finishTrial(undone, [], x, recipe, x.stamp + 2)[0]),
    212,
  );
});
test("one bag, week reservations, incompatible grind and stock change at finish", () => {
  const small = { ...b, initial: 10, uses: [] };
  assert.ok(
    stock([small, { ...small, uid: "other" }], [], r, 1).every((x) => !x.ok),
  );
  const list = [{ ...small, initial: 30 }];
  assert.ok(stock(list, [], r, 1)[0].ok);
  const slots = [
    { r, uid: b.uid, day: shift(today(), 2), stamp: 0, name: "planned" },
  ];
  assert.equal(stock(list, slots, r, 1)[0].grams, 10);
  assert.equal(finishTrial(list, slots, trial, r, trial.stamp), list);
  assert.equal(stock([{ ...b, grind: 2 }], [], r, 1)[0].ok, false);
  assert.equal(finishTrial([small], [], trial, r, trial.stamp)[0], small);
});
test("reading comparison preserves zero and missing", () => {
  const x = compareReadings(
    { r, entry: { readings: { 0: 0 } } },
    { r, entry: { readings: { 0: 12 } } },
  );
  assert.equal(x.max, 12);
  assert.equal(x.paths[0].final, undefined);
});
test("reset loses the claim but the planned day can consume its own dose",()=>{
 const day=today(), tomorrow=shift(day,1)
 const initial=[{...b,initial:60}]
 assert.equal(balance(initial[0]),40)
 const later=[{r,uid:b.uid,day:tomorrow,stamp:0,name:"Tomorrow"}]
 const done=finishTrial(initial,later,trial,r,trial.stamp)
 assert.equal(balance(done[0]),20)
 assert.equal(stock(done,later,r,1,0)[0].ok,false)
 assert.equal(stock(done,later,r,1,trial.stamp+1)[0].ok,false)
 assert.equal(stock(done,later,r,1,tomorrow)[0].ok,false)
 const own=[{...later[0],day,stamp:trial.stamp+2}]
 assert.equal(stock(done,own,r,1,day)[0].ok,true)
 assert.equal(stock(done,own,r,1,trial.stamp+2)[0].ok,true)
 assert.equal(stock(done,own,r,1,trial.stamp+1)[0].ok,false)
})

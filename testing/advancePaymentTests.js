const assert = require("node:assert/strict");
const { calculateAdvancePayment } = require("../helpers/advancePayment");

assert.deepEqual(calculateAdvancePayment(20000), {
  monthlyRent: 20000,
  advance: 5000,
  remaining: 15000,
});
assert.deepEqual(calculateAdvancePayment(19999), {
  monthlyRent: 19999,
  advance: 5000,
  remaining: 14999,
});
assert.throws(() => calculateAdvancePayment(0), /positive whole NPR amount/);
assert.throws(() => calculateAdvancePayment(12.5), /positive whole NPR amount/);

console.log("25% advance payment calculations passed.");

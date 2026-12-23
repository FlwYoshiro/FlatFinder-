const assert = require("node:assert/strict");
const { isAvailableListing } = require("../helpers/roles");

const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, "0")}-${String(tomorrowDate.getDate()).padStart(2, "0")}`;

assert.equal(isAvailableListing({ availability: "booked", bookedUntil: tomorrow }), false);
assert.equal(isAvailableListing({ availability: "booked", bookedUntil: today }), true);
assert.equal(isAvailableListing({ availability: "unavailable", bookedUntil: today }), false);
assert.equal(isAvailableListing({ availability: "available" }), true);

console.log("Booked listing visibility tests passed.");

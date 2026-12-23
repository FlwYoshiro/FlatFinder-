function calculateAdvancePayment(monthlyRent) {
  const rent = Number(monthlyRent);
  if (!Number.isSafeInteger(rent) || rent <= 0) {
    throw new Error("Monthly rent must be a positive whole NPR amount.");
  }
  const advance = Math.round(rent * 0.25);
  return {
    monthlyRent: rent,
    advance,
    remaining: rent - advance,
  };
}

module.exports = { calculateAdvancePayment };

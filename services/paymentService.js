export async function initializeEsewaPayment({ userId, amount, description }) {
  const transactionId = `ESW-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
  const paymentUrl = `https://esewa.com.np/epay/main?amt=${encodeURIComponent(amount)}&pid=${encodeURIComponent(transactionId)}&su=${encodeURIComponent("https://your-app.example.com/payment-success")}&fu=${encodeURIComponent("https://your-app.example.com/payment-fail")}`;
  const qrData = paymentUrl;
  return {
    transactionId,
    paymentUrl,
    qrData,
    amount,
    description,
    userId,
  };
}

export async function verifyEsewaPayment(transactionId) {
  await new Promise((resolve) => setTimeout(resolve, 1200));
  return {
    success: true,
    transactionId,
    verifiedAt: new Date().toISOString(),
  };
}

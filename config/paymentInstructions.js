export const paymentInstructions = {
  method: process.env.EXPO_PUBLIC_PAYMENT_METHOD || "",
  payee: process.env.EXPO_PUBLIC_PAYMENT_PAYEE || "",
  account: process.env.EXPO_PUBLIC_PAYMENT_ACCOUNT || "",
  instructions: process.env.EXPO_PUBLIC_PAYMENT_INSTRUCTIONS || "",
};

export const hasPaymentInstructions = Object.values(paymentInstructions).every(
  (value) => typeof value === "string" && value.trim().length > 0
);

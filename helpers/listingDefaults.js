import { imageForListing } from "../config/propertyImages";

function hashString(str) {
  let h = 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function buildDefaultPaymentMethods() {
  return [
    { type: "eSewa / Phone", value: "9801234567" },
  ];
}

export function sanitizePaymentMethods(paymentMethods) {
  const cleaned = Array.isArray(paymentMethods)
    ? paymentMethods
        .map((method) => ({
          type: String(method?.type || "Other"),
          value: String(method?.value || "").trim(),
          qrImage: method?.qrImage || null,
        }))
        .filter((method) => method.value)
    : [];

  if (!cleaned.length) return buildDefaultPaymentMethods();

  // Keep only the first available method; prefer eSewa / Phone when present
  const preferred = cleaned.find((m) => /esewa|phone/i.test(String(m.type))) || cleaned[0];
  return [preferred];
}

export function resolveListingImage(listing, index = 0) {
  if (listing?.image || listing?.imageUrl) {
    return listing.image ?? listing.imageUrl;
  }
  return imageForListing(listing, index);
}

export function buildRandomPaymentMethods(listing) {
  const seed = hashString(listing?.id || listing?.title || JSON.stringify(listing));
  const phone = `98${(10000000 + (seed % 90000000)).toString().slice(0, 8)}`;
  const esewa = `980${(1000000 + (seed % 9000000)).toString().slice(0, 7)}`;
  const bankAcc = `A/C ${10000000 + (seed % 90000000)} | Nabil Bank`;

  return [
    { type: "eSewa / Phone", value: esewa || phone },
  ];
}

export function ensureListingDefaults(listing) {
  if (!listing) return listing;
  const withDefaults = { ...listing };
  if (!withDefaults.postedBy) {
    // synthesize an id from email or title
    if (withDefaults.postedByEmail) {
      withDefaults.postedBy = `seller:${withDefaults.postedByEmail}`;
    } else {
      const seed = hashString(withDefaults.id || withDefaults.title || JSON.stringify(withDefaults));
      withDefaults.postedBy = `seller-${seed}`;
    }
  }
  if (!withDefaults.postedByEmail) {
    const seed = hashString(withDefaults.id || withDefaults.title || JSON.stringify(withDefaults));
    withDefaults.postedByEmail = `seller${seed}@example.com`;
  }
  if (!Array.isArray(withDefaults.paymentMethods) || withDefaults.paymentMethods.length === 0) {
    withDefaults.paymentMethods = buildRandomPaymentMethods(withDefaults);
  } else if (Array.isArray(withDefaults.paymentMethods) && withDefaults.paymentMethods.length > 1) {
    // Normalize existing multi-method listings to single primary method
    withDefaults.paymentMethods = sanitizePaymentMethods(withDefaults.paymentMethods);
  }
  if (!withDefaults.postedByName) {
    withDefaults.postedByName = withDefaults.postedByEmail || withDefaults.postedBy || "Seller";
  }
  return withDefaults;
}

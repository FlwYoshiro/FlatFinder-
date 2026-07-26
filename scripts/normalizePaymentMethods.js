// scripts/normalizePaymentMethods.js
// Normalize stored listing paymentMethods to a single preferred method (prefer eSewa/Phone)
// Usage: node scripts/normalizePaymentMethods.js

const admin = require("firebase-admin");
const path = require("path");

try {
  const serviceAccount = require("../serviceAccountKey.json");
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
} catch (e) {
  console.error("Missing serviceAccountKey.json — place it at project root or set up credentials.");
  process.exit(1);
}

const db = admin.firestore();

function normalizeMethods(input) {
  let arr = [];
  if (Array.isArray(input)) {
    arr = input.map((m) => ({ type: String(m?.type || "Other"), value: String(m?.value || "").trim(), qrImage: m?.qrImage || null })).filter(m => m.value);
  } else if (input && typeof input === 'object') {
    arr = [{ type: String(input.type || "Other"), value: String(input.value || "").trim(), qrImage: input.qrImage || null }].filter(m => m.value);
  }

  if (!arr.length) return [{ type: "eSewa / Phone", value: "9801234567" }];
  const preferred = arr.find((m) => /esewa|phone/i.test(String(m.type))) || arr[0];
  return [preferred];
}

async function run() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const limitArg = args.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) || undefined : undefined;

  const snap = await db.collection('listings').get();
  console.log(`Found ${snap.size} listings`);
  let updated = 0;
  const changes = [];

  const docs = limit ? snap.docs.slice(0, limit) : snap.docs;
  for (const doc of docs) {
    const data = doc.data();
    const normalized = normalizeMethods(data.paymentMethods);
    const same = Array.isArray(data.paymentMethods) && data.paymentMethods.length === 1 && data.paymentMethods[0]?.type === normalized[0].type && String(data.paymentMethods[0]?.value || '') === String(normalized[0].value || '');
    if (!same) {
      changes.push({ id: doc.id, before: data.paymentMethods, after: normalized });
      if (apply) {
        await db.collection('listings').doc(doc.id).update({ paymentMethods: normalized, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        updated++;
        console.log(`Applied update ${doc.id} -> ${JSON.stringify(normalized[0])}`);
      }
    }
  }

  console.log(`Preview: ${changes.length} listings would be changed.`);
  if (!apply) {
    console.log("Dry-run mode (no changes applied). To apply, re-run with --apply");
  } else {
    console.log(`Done. Applied updates to ${updated} listings.`);
  }

  // Print sample of changes (first 10)
  if (changes.length) {
    console.log("Sample changes:");
    changes.slice(0, 10).forEach((c) => console.log(`- ${c.id}: -> ${JSON.stringify(c.after[0])}`));
  }

  process.exit(0);
}

run().catch((e) => { console.error(e); process.exit(1); });

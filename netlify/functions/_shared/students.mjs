import { getStore } from "@netlify/blobs";

// One JSON blob per student, keyed by lowercased email. Chosen over Netlify Database
// because this is a simple keyed lookup (no joins/queries) with no meaningful write
// contention — each student only ever writes their own key.
function store() {
  return getStore({ name: "bootcamp-students", consistency: "strong" });
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export async function getStudent(email) {
  const key = normalizeEmail(email);
  if (!key) return null;
  return store().get(key, { type: "json" });
}

// Records (or re-records) a purchase without ever erasing existing progress —
// verify-purchase can be hit more than once for the same session.
export async function recordPurchase(email, purchase) {
  const key = normalizeEmail(email);
  if (!key) throw new Error("recordPurchase called without an email");
  const existing = await getStudent(key);
  const record = {
    email: key,
    purchasedAt: existing?.purchasedAt || new Date().toISOString(),
    stripeSessionId: purchase.stripeSessionId,
    progress: existing?.progress || {},
  };
  await store().setJSON(key, record);
  return record;
}

export async function setProgress(email, lessonId, done) {
  const key = normalizeEmail(email);
  const existing = await getStudent(key);
  if (!existing) return null;
  const progress = { ...existing.progress };
  if (done) progress[lessonId] = true;
  else delete progress[lessonId];
  const record = { ...existing, progress };
  await store().setJSON(key, record);
  return record;
}

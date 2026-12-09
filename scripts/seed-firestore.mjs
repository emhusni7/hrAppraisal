// Mengisi data awal (karyawan, kontrak, contoh penilaian) ke Firestore.
//
//   npm run seed:firestore            -> hanya jika collection "contracts" masih kosong
//   npm run seed:firestore -- --force -> timpa data karyawan, kontrak, contoh penilaian & counter
//
// Membaca kredensial dari .env.local (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)
// atau FIRESTORE_EMULATOR_HOST untuk emulator lokal.
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { buildSeed } from "../lib/seed.js";

const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIRESTORE_EMULATOR_HOST } = process.env;
const force = process.argv.includes("--force");

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

let app;
if (FIRESTORE_EMULATOR_HOST) {
  app = initializeApp({ projectId: FIREBASE_PROJECT_ID || "demo-penilaian" });
} else {
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    fail("Isi FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL dan FIREBASE_PRIVATE_KEY di .env.local.");
  }
  const privateKey = FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n");
  if (!privateKey.includes("BEGIN PRIVATE KEY")) {
    fail('FIREBASE_PRIVATE_KEY tidak valid. Salin nilai "private_key" dari file JSON service account secara utuh.');
  }
  app = initializeApp({
    credential: cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey }),
  });
}

const db = getFirestore(app);
const seed = buildSeed();

const existing = await db.collection("contracts").limit(1).get();
if (!existing.empty && !force) {
  fail('Collection "contracts" sudah berisi data. Jalankan dengan --force untuk menimpa.');
}

const batch = db.batch();
for (const { id, ...employee } of seed.employees) {
  batch.set(db.collection("employees").doc(String(id)), employee);
}
for (const { id, ...contract } of seed.contracts) {
  batch.set(db.collection("contracts").doc(String(id)), {
    ...contract,
    employee_id: String(contract.employee_id),
  });
}
for (const { id, ...appraisal } of seed.appraisals) {
  batch.set(db.collection("appraisals").doc(`seed-${id}`), {
    ...appraisal,
    contract_id: String(appraisal.contract_id),
    employee_id: String(appraisal.employee_id),
    lines: appraisal.lines.map((line, i) => ({ ...line, id: i + 1 })),
  });
}
batch.set(db.collection("counters").doc("appraisal"), { next: seed.sequence.appraisal_name });

await batch.commit();
console.log(
  `✔ Firestore (${FIREBASE_PROJECT_ID || "emulator"}): ${seed.employees.length} karyawan, ` +
    `${seed.contracts.length} kontrak, ${seed.appraisals.length} contoh penilaian.`,
);
process.exit(0);

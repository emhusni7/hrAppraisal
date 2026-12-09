import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

let db;

// Koneksi Firestore via Firebase Admin SDK (hanya di server).
// Admin SDK tidak terkena Security Rules, jadi rules boleh menolak semua akses dari browser.
export function firestore() {
  if (db) return db;

  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIRESTORE_EMULATOR_HOST } =
    process.env;

  let app = getApps()[0];
  if (!app) {
    if (FIRESTORE_EMULATOR_HOST) {
      // Firestore Emulator lokal: tidak butuh service account
      app = initializeApp({ projectId: FIREBASE_PROJECT_ID || "demo-penilaian" });
    } else {
      if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
        throw new Error(
          "Firestore belum dikonfigurasi. Isi FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL dan FIREBASE_PRIVATE_KEY di .env.local.",
        );
      }
      const privateKey = FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n");
      if (!privateKey.includes("BEGIN PRIVATE KEY")) {
        throw new Error(
          "FIREBASE_PRIVATE_KEY tidak valid. Salin nilai \"private_key\" dari file JSON service account secara utuh (diawali -----BEGIN PRIVATE KEY-----).",
        );
      }
      app = initializeApp({
        credential: cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey }),
      });
    }
  }

  db = getFirestore(app);
  return db;
}

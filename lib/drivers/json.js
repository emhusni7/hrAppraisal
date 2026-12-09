// Driver penyimpanan file JSON lokal (data/db.json). Dipakai saat DB_DRIVER bukan "firestore".
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { buildSeed } from "../seed.js";
import {
  appraisalView,
  assertDeletable,
  assertEditable,
  checkHeader,
  cleanLines,
  contractView,
  filterAndSort,
  message,
  nowISO,
  resolveTransition,
  sameId,
  sequenceName,
} from "./shared.js";

const DB_FILE = path.join(process.cwd(), "data", "db.json");

let writeQueue = Promise.resolve();

async function readDb() {
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8"));
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
    const seed = buildSeed();
    await saveDb(seed);
    return seed;
  }
}

async function saveDb(db) {
  await fs.mkdir(path.dirname(DB_FILE), { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DB_FILE);
}

// Menjalankan perubahan satu per satu agar tidak saling menimpa.
function mutate(fn) {
  const run = writeQueue.then(async () => {
    const db = await readDb();
    const result = await fn(db);
    await saveDb(db);
    return result;
  });
  writeQueue = run.catch(() => {});
  return run;
}

const findAppraisal = (db, id) => db.appraisals.find((a) => sameId(a.id, id));

export async function listContracts() {
  const db = await readDb();
  return db.contracts.map((c) => ({
    ...contractView(c, db.employees),
    appraisal_count: db.appraisals.filter((a) => sameId(a.contract_id, c.id)).length,
  }));
}

export async function listAppraisals(filters) {
  const db = await readDb();
  return filterAndSort(
    db.appraisals.map((rec) => appraisalView(rec, db.contracts, db.employees)),
    filters,
  );
}

export async function getAppraisal(id) {
  const db = await readDb();
  const rec = findAppraisal(db, id);
  return rec ? appraisalView(rec, db.contracts, db.employees) : null;
}

export function createAppraisal(data, user) {
  return mutate((db) => {
    const contract = checkHeader(db.contracts, data);
    const rec = {
      id: db.sequence.appraisal_id++,
      name: sequenceName(data.date_submit, db.sequence.appraisal_name++),
      contract_id: contract.id,
      employee_id: contract.employee_id, // related="contract_id.employee_id", store=True
      date_submit: data.date_submit,
      state: "new",
      lines: cleanLines(data.lines),
      messages: [message(user, "Penilaian dibuat")],
      write_date: nowISO(),
    };
    db.appraisals.push(rec);
    return String(rec.id);
  });
}

export function updateAppraisal(id, data, user) {
  return mutate((db) => {
    const rec = findAppraisal(db, id);
    assertEditable(rec);
    const contract = checkHeader(db.contracts, data);
    if (!sameId(rec.contract_id, contract.id)) {
      const old = db.contracts.find((c) => sameId(c.id, rec.contract_id));
      rec.messages.push(message(user, `Kontrak: ${old?.name ?? "-"} → ${contract.name}`));
    }
    Object.assign(rec, {
      contract_id: contract.id,
      employee_id: contract.employee_id,
      date_submit: data.date_submit,
      lines: cleanLines(data.lines),
      write_date: nowISO(),
    });
    return String(rec.id);
  });
}

export function changeState(id, action, user) {
  return mutate((db) => {
    const rec = findAppraisal(db, id);
    const { to, log } = resolveTransition(rec, action);
    rec.messages.push(message(user, log));
    rec.state = to;
    rec.write_date = nowISO();
    return String(rec.id);
  });
}

export function deleteAppraisal(id) {
  return mutate((db) => {
    const rec = findAppraisal(db, id);
    if (!rec) return;
    assertDeletable(rec);
    db.appraisals = db.appraisals.filter((a) => a !== rec);
  });
}

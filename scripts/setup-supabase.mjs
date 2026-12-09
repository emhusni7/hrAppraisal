// Membuat / memigrasi tabel (supabase/schema.sql) lalu mengisi data awal (user & contoh penilaian).
//
//   npm run db:setup            -> buat / migrasi tabel; isi data contoh hanya untuk tabel yang masih kosong
//   npm run db:setup -- --force -> buat / migrasi tabel; HAPUS semua data lalu isi ulang data contoh
//
// Membaca DATABASE_URL dari .env.local.
import fs from "node:fs/promises";
import postgres from "postgres";
import { postgresOptions } from "../lib/postgres-options.js";
import { buildSeed } from "../lib/seed.js";

const force = process.argv.includes("--force");

let sql;
try {
  sql = postgres(...postgresOptions());
} catch (err) {
  console.error(`\n✖ ${err.message}\n`);
  process.exit(1);
}

try {
  const schema = await fs.readFile(new URL("../supabase/schema.sql", import.meta.url), "utf8");
  await sql.unsafe(schema).simple();
  console.log("✔ Skema tabel siap (supabase/schema.sql).");

  const seed = buildSeed();
  await sql.begin(async (tx) => {
    if (force) await tx`truncate appraisal_messages, appraisal_lines, appraisals, users restart identity`;
    const [{ users, appraisals }] = await tx`
      select (select count(*)::int from users) as users, (select count(*)::int from appraisals) as appraisals`;

    if (users === 0) {
      await tx`insert into users ${tx(seed.users)}`;
      console.log(`✔ User contoh: ID ${seed.users.map((u) => u.id).join(", ")}.`);
    } else {
      console.log(`• Tabel "users" sudah berisi ${users} user, tidak diisi.`);
    }

    if (appraisals === 0) {
      for (const { lines, messages, ...appraisal } of seed.appraisals) {
        await tx`insert into appraisals ${tx(appraisal)}`;
        await tx`insert into appraisal_lines ${tx(lines.map(({ id, ...line }) => ({ ...line, appraisal_id: appraisal.id })))}`;
        if (messages.length) {
          await tx`insert into appraisal_messages ${tx(messages.map((m) => ({ ...m, appraisal_id: appraisal.id })))}`;
        }
      }
      // id diisi manual di atas, jadi penghitung identity disesuaikan agar data baru dari backend tidak bentrok
      await tx`select setval(pg_get_serial_sequence('appraisals', 'id'), (select max(id) from appraisals))`;
      console.log(`✔ Penilaian contoh: ${seed.appraisals.length} record.`);
    } else {
      console.log(`• Tabel "appraisals" sudah berisi ${appraisals} record, tidak diisi. Pakai --force untuk mengisi ulang.`);
    }
  });
} catch (err) {
  console.error(`\n✖ ${err.message}\n`);
  process.exitCode = 1;
} finally {
  await sql.end();
}

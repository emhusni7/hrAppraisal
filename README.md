# Web App Penilaian Karyawan Kontrak

Web app Next.js (JavaScript/JSX, tanpa TypeScript) untuk model Odoo
`hr.contract.appraisal` dan `hr.contract.appraisal.line` (modul `hr_shift`).

## Menjalankan

```bash
npm install
npm run dev
```

Buka http://localhost:3000.

## Login

Login cukup dengan **ID** atasan, tanpa password. ID harus terdaftar di tabel `users`.
Setelah login, user hanya melihat dan mengubah penilaian dengan `atasan_id` = ID tersebut.
Data contoh: ID `1` (2 penilaian), ID `2` (2 penilaian), ID `3` (belum ada penilaian).

Karena tanpa password, siapa pun yang tahu sebuah ID bisa masuk sebagai atasan tersebut.

Sesi disimpan di cookie httpOnly yang ditandatangani (HMAC). Untuk production, salin
`.env.example` ke `.env.local` dan isi `AUTH_SECRET` dengan string acak panjang.

## Fitur

Record penilaian **dibuat oleh Odoo / backend** (insert ke tabel `appraisals` dan `appraisal_lines`).
Web tidak bisa membuat maupun menghapus penilaian.

- **Penilaian Karyawan** (`/appraisals`): daftar penilaian milik atasan yang login, dengan pencarian
  (nomor/karyawan/kontrak) dan filter status.
- **Form penilaian** (`/appraisals/[id]`):
  - Header readonly: Nomor Pengajuan, Kontrak, Karyawan, Atasan (ID).
    Yang bisa diubah: Tanggal Pengajuan dan Diperpanjang (bulan, 0 - 12).
  - Tombol Submit (New → Submitted), Done (Submitted → Done), Kembalikan ke Submit (Done → Submitted)
    dan statusbar New → Submitted → Done.
  - Tab **Penilaian Prestasi Kerja**: 10 aspek, skor 0 - 10, Keterangan (CN), Catatan, total & klasifikasi.
  - Tab **Evaluasi Perilaku**: 4 faktor, Bobot tetap 3, 3, 3, 2 (readonly, diatur di Odoo) x Nilai 0 - 30, total & klasifikasi.
  - Status Done: form readonly.
  - Riwayat perubahan status (pengganti chatter).
  - Penilaian milik atasan lain tidak bisa dibuka (404).

## Struktur

```
app/
  actions.js              Server actions (login, logout, simpan, ubah status)
  login/                  Halaman login (ID saja)
  (app)/                  Halaman yang wajib login
    appraisals/           Daftar, detail
components/               Komponen UI (AppraisalForm, Navbar, dll.)
lib/
  appraisal.js            Field, kriteria default, validasi, klasifikasi (dari model Odoo)
  auth.js                 Login dengan ID + sesi cookie
  db.js                   Pemilih driver penyimpanan (Supabase / JSON)
  drivers/                supabase.js, json.js, shared.js
  postgres.js             Pool koneksi ke database Supabase
  seed.js                 Data contoh user & penilaian
scripts/setup-supabase.mjs  Buat tabel + isi data contoh (npm run db:setup)
supabase/schema.sql       Skema tabel Supabase
```

## Data

Penyimpanan dipilih lewat `DB_DRIVER` di `.env.local`:

- `supabase`: database PostgreSQL di Supabase, diakses hanya dari server Next.js (`DATABASE_URL`).
- `postgres`: PostgreSQL langsung (server sendiri / jaringan kantor), lewat URL di `DATABASE_URL`.
  Tabel dan kodenya sama dengan Supabase (lihat "Setup PostgreSQL langsung" di bawah).
- `json` (default): file `data/db.json`, dibuat otomatis dari `lib/seed.js`. Hapus file itu untuk reset.

### Setup Supabase

1. [supabase.com](https://supabase.com): buat project baru (region disarankan Southeast Asia (Singapore)),
   simpan password database-nya.
2. Di project, klik **Connect** > **Connection string** > **Transaction pooler**, salin URL-nya
   (`postgresql://postgres.<ref>:[YOUR-PASSWORD]@aws-0-<region>.pooler.supabase.com:6543/postgres`).
   Ganti `[YOUR-PASSWORD]` termasuk tanda kurung sikunya; karakter khusus pada password di-encode (mis. `@` menjadi `%40`).
3. Isi `.env.local` (lihat `.env.example`):
   ```
   DB_DRIVER=supabase
   DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
   ```
4. Buat tabel dan isi data awal (user & contoh penilaian):
   ```bash
   npm run db:setup            # buat / migrasi tabel; isi data contoh hanya untuk tabel yang masih kosong
   npm run db:setup -- --force # HAPUS semua data lalu isi ulang data contoh
   ```
   Alternatif: tempel isi `supabase/schema.sql` di Supabase > SQL Editor (tanpa data contoh).
5. Restart `npm run dev`. Label di navbar menunjukkan penyimpanan aktif (SUPABASE / JSON LOKAL).

### Setup PostgreSQL langsung

1. Buat database kosong di server PostgreSQL, mis. `createdb nama_db` (user-nya perlu hak membuat tabel).
2. Isi `.env.local`:
   ```
   DB_DRIVER=postgres
   DATABASE_URL=postgresql://user:password@192.168.1.10:5432/nama_db
   ```
   SSL otomatis: dipakai bila server mendukung, bila tidak tetap terhubung tanpa SSL.
   Tambahkan `?sslmode=require` untuk mewajibkan SSL atau `?sslmode=disable` untuk mematikannya.
3. Jalankan `npm run db:setup` (sama seperti Supabase), lalu restart `npm run dev`.
4. Di Odoo, koneksi sinkronisasi harus menunjuk ke database yang sama.

Tabel memakai Row Level Security tanpa policy. Di PostgreSQL biasa, hanya pemilik tabel (user yang
menjalankan `db:setup`) dan superuser yang bisa membaca/menulis; user lain hanya melihat tabel kosong.
Jadi pakai user yang sama untuk webApp, `db:setup` dan sinkronisasi Odoo.

Server Next.js harus bisa menjangkau host database. Bila app di-deploy di Netlify, database di jaringan
kantor (mis. `192.168.x.x`) tidak bisa dijangkau; pakai Supabase atau buka akses database ke internet.

Row Level Security aktif tanpa policy, jadi akses langsung lewat API Supabase (anon key) ditolak;
app tetap bisa baca/tulis karena terhubung langsung ke Postgres dari server.

Struktur tabel (`supabase/schema.sql`):

| Tabel | Isi |
|---|---|
| `users` | atasan yang boleh login: id |
| `appraisals` | hr.contract.appraisal: name, contract_name, employee_name, atasan_id (→ users.id), date_submit, diperpanjang_bulan (0 - 12), state, write_date |
| `appraisal_lines` | hr.contract.appraisal.line: appraisal_id, line_type, sequence, name, name_cn, nilai, bobot, catatan |
| `appraisal_messages` | log perubahan status: appraisal_id, date, author, body |

`name`, `contract_name`, `employee_name` dan `atasan_id` diisi oleh Odoo / backend dan readonly di web.
`atasan_id` harus berupa ID yang sudah ada di tabel `users`.

Kode penyimpanan ada di `lib/drivers/` (`json.js`, `supabase.js`, logika bersama di `shared.js`);
koneksi database di `lib/postgres.js`.

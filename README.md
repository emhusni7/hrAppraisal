# Web App Penilaian Karyawan Kontrak

Web app Next.js (JavaScript/JSX, tanpa TypeScript) untuk model Odoo
`hr.contract.appraisal` dan `hr.contract.appraisal.line` (modul `hr_shift`).

## Menjalankan

```bash
npm install
npm run dev
```

Buka http://localhost:3000.

## Login (sementara)

User statis ada di `lib/users.js`:

| Username | Password    | Role       |
|----------|-------------|------------|
| admin    | admin123    | HR Manager |
| hr       | hr123       | HR Officer |
| manager  | manager123  | Manager    |

Sesi disimpan di cookie httpOnly yang ditandatangani (HMAC). Untuk production, salin
`.env.example` ke `.env.local` dan isi `AUTH_SECRET` dengan string acak panjang.

## Fitur

- **Penilaian Karyawan** (`/appraisals`): daftar dengan pencarian (nomor/karyawan/kontrak) dan filter status.
- **Form penilaian** (`/appraisals/[id]`, `/appraisals/new`):
  - Header: Nomor Pengajuan (sequence `APR/<tahun>/0001`), Kontrak, Karyawan (otomatis dari kontrak), Tanggal Pengajuan.
  - Tombol Submit / Done / Kembalikan ke New dan statusbar New → Submitted → Done.
  - Tab **Penilaian Prestasi Kerja**: 10 aspek, skor 0 - 10, Keterangan (CN), Catatan, total & klasifikasi.
  - Tab **Evaluasi Perilaku**: 4 faktor, Bobot 0 - 3 x Nilai 0 - 30, total & klasifikasi.
  - Status Done: form readonly dan tidak bisa dihapus.
  - Riwayat perubahan status (pengganti chatter).
- **Kontrak** (`/contracts`): tombol "Buat Penilaian" (seperti `action_create_appraisal` di Odoo).

## Struktur

```
app/
  actions.js              Server actions (login, logout, simpan, ubah status, hapus)
  login/                  Halaman login
  (app)/                  Halaman yang wajib login
    appraisals/           Daftar, baru, detail
    contracts/            Daftar kontrak
components/               Komponen UI (AppraisalForm, Navbar, dll.)
lib/
  appraisal.js            Field, kriteria default, validasi, klasifikasi (dari model Odoo)
  auth.js                 Sesi cookie
  db.js                   Penyimpanan sementara (data/db.json)
  seed.js                 Data contoh karyawan, kontrak, penilaian
  users.js                User statis sementara
```

## Data

Penyimpanan dipilih lewat `DB_DRIVER` di `.env.local`:

- `json` (default): file `data/db.json`, dibuat otomatis dari `lib/seed.js`. Hapus file itu untuk reset.
- `firestore`: Cloud Firestore lewat Firebase Admin SDK (hanya di server).

### Setup Firestore

1. Firebase Console: buat project, lalu **Build > Firestore Database > Create database**
   (lokasi disarankan `asia-southeast2`, mode production).
2. **Project settings > Service accounts > Generate new private key**, lalu isi `.env.local`
   (lihat `.env.example`): `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `DB_DRIVER=firestore`.
3. Isi data awal (karyawan, kontrak, contoh penilaian):
   ```bash
   npm run seed:firestore            # hanya jika masih kosong
   npm run seed:firestore -- --force # timpa data contoh
   ```
4. Pasang rules dari `firestore.rules` (Firestore > Rules). Rules menolak semua akses dari browser;
   app tetap bisa baca/tulis karena memakai Admin SDK di server.
5. Restart `npm run dev`. Label di navbar menunjukkan penyimpanan aktif (FIRESTORE / JSON LOKAL).

Struktur collection:

| Collection | Isi |
|---|---|
| `employees/{id}` | name, job, department |
| `contracts/{id}` | name, employee_id, date_start, date_end, state |
| `appraisals/{id}` | name, contract_id, employee_id, date_submit, state, lines[] (appraisal line), messages[], write_date |
| `counters/appraisal` | next: nomor urut berikutnya untuk `APR/<tahun>/0001` |

Kode penyimpanan ada di `lib/drivers/` (`json.js`, `firestore.js`, logika bersama di `shared.js`).

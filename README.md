# Karsa Academics — SiNilai

Sistem Informasi Manajemen Akademik & Penilaian Siswa berbasis **Laravel 12**, **Inertia.js**, **React 19**, dan **Tailwind CSS v4**, dilengkapi lembar kerja input nilai bergaya spreadsheet serta fitur **Excel Score Switch** (copy-paste massal dari Excel).

---

## Tech Stack

- **Backend:** PHP `^8.2`, Laravel `^12.0`, Eloquent ORM, MySQL / MariaDB
- **Frontend:** React `^19.2`, Inertia.js (`@inertiajs/react`), Tailwind CSS `^4.0`, RemixIcon, Vite `^7.0`

---

## Fitur Utama

### 1. Autentikasi & Manajemen Akses
- Login menggunakan akun ber-ID unik 10 karakter (`users.id`) dengan role `admin`, `teacher`, dan `supervisor`.
- Popup konfirmasi peringatan saat logout agar perubahan data tidak hilang secara tidak sengaja.

### 2. Master Data Terstruktur
- **Prioritas 1 (Dasar):**
  - **Tahun Ajaran** (`academic_years`): Pengelolaan periode & semester (`ganjil`/`genap`) dengan satu periode aktif.
  - **Mata Pelajaran** (`subjects`): Kode mapel unik & nama mata pelajaran.
  - **Data Siswa** (`students`): Identitas siswa & `nis` unik (mendukung filter status aktif/nonaktif).
  - **Data Guru** (`teachers`): Kode guru, nama lengkap, serta tautan opsional ke akun `users`.
- **Prioritas 2 (Lanjutan):**
  - **Data Kelas & Anggota** (`classrooms`, `classroom_student`): Pengelolaan kelas per tahun ajaran dan sinkronisasi anggota siswa aktif.
  - **Tujuan Pembelajaran / TP** (`learning_objectives`): Pengelolaan kode, judul, dan deskripsi TP per mata pelajaran & tingkat kelas.
  - **Kategori Penilaian** (`assessment_categories`): Dibatasi ketat ke dua mode — `KOGNITIF` (`numeric`, bobot rapor `100%`) dan `CATATAN` (`note_only`, bobot rapor `0%`).
- **Akses Sistem:**
  - **Manajemen Akun** (`users`): CRUD akun pengguna beserta role.

### 3. Akademik, Input Nilai & Excel Score Switch
- **Sesi & Komponen Penilaian** (`assessment_sessions`, `assessment_components`): Pengelolaan header sesi pembelajaran/asesmen dan kolom komponen skor dinamis untuk mode `KOGNITIF`.
- **Lembar Kerja Input Nilai & Score Switch** (`student_grades`, `student_behavior_notes`):
  - **Excel Score Switch:** Copy-paste data nilai langsung dari Excel (1 kolom atau multi-kolom) dengan mode pencocokan `AUTO`, `ROW_ORDER`, dan `NIS_LOOKUP`.
  - **Bulk Upsert Transaksional:** Penyimpanan massal menggunakan Eloquent `upsert()` di dalam `DB::transaction()`.
  - **Normalisasi Skor & Predikat:** Kalkulasi nilai ternormalisasi `(raw_score / score_max) * 100` melalui Eloquent Accessor, lengkap dengan predikat (`A`–`D`), status ketuntasan KKM, serta 4 kartu KPI real-time.
  - **Kontrol Tambahan:** *Batch Fill* sel kosong, tambah & hapus kolom komponen nilai langsung dari tabel, *direct paste* `Ctrl+V` di sel, navigasi keyboard spreadsheet, catatan singkat per baris (`inline_note`), serta Export CSV.
- **Poin Keaktifan Berbasis TP** (`student_tp_points`): Ledger poin siswa yang terikat ketat pada `learning_objective_id` dan `classroom_id`, lengkap dengan rekap total poin menggunakan Eloquent `withSum`.
- **Catatan Perilaku Siswa** (`student_behavior_notes`): Pencatatan observasi perilaku (`POSITIF`, `NETRAL`, `PERLU_PEMBINAAN`) pada sesi berkategori `CATATAN`.
- **Log Audit Nilai** (`grade_audit_logs`): Jejak audit permanen (*immutable*) yang merekam setiap perubahan nilai, poin TP, dan catatan perilaku beserta aktor, waktu, dan metode input (`manual`, `excel_switch`, `batch_fill`).

---

## Instalasi & Menjalankan Proyek

### 1. Prasyarat
- PHP >= 8.2 & Composer
- Node.js & npm
- MySQL 8.0+ / MariaDB 10.11+

### 2. Setup Dependensi & Environment
```bash
git clone <repository-url>
cd Karsa-Academics

composer install
npm install

cp .env.example .env
php artisan key:generate
```

Sesuaikan konfigurasi database pada file `.env` (`DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`).

### 3. Migrasi & Seeding Database
```bash
php artisan migrate:fresh --seed
```

Perintah di atas akan membuat seluruh tabel dan mengisi data awal pengujian melalui `DatabaseSeeder` (`MasterPriorityOneSeeder`, `MasterPriorityTwoSeeder`, dan `AcademicTransactionSeeder`).

### 4. Build Aset & Jalankan Server
Untuk mode produksi:
```bash
npm run build
php artisan serve
```

Untuk mode pengembangan (hot-reload):
```bash
npm run dev
# di terminal lain:
php artisan serve
```

---

## Akun Pengujian Default (Seeder)

| Username | Email | Role | Password |
| :--- | :--- | :--- | :--- |
| `admin` | `admin@example.com` | `admin` | `password` |
| `guru` | `guru@example.com` | `teacher` | `password` |
| `kornelius` | `kornelius@example.com` | `teacher` | `password` |
| `supervisor` | `supervisor@example.com` | `supervisor` | `password` |

---

## Lisensi

Proyek ini menggunakan lisensi [MIT](https://opensource.org/licenses/MIT).

# Daily Finance Tracker

Platform web sederhana untuk mencatat pengeluaran harian dengan **Google Sheets sebagai database**. Data dari website akan masuk ke spreadsheet, dan perubahan di spreadsheet akan tampil di website (auto-refresh setiap 30 detik).

## Tech Stack

- React + Vite + TypeScript
- Tailwind CSS v4
- Radix UI
- Magic UI (animated gradient, shimmer button, dot pattern, number ticker)
- TanStack Query
- Plus Jakarta Sans
- Dark & Light mode (tema mengikuti [pbagastama.netlify.app](https://pbagastama.netlify.app/))

## Google Sheet

Spreadsheet: [Daily Tracker Financial](https://docs.google.com/spreadsheets/d/1IQ8Lk_9jafEvK6zJVyq1aFWoHM7e3xjzqIQxkZybW0Y/edit?usp=sharing)

Kolom data:
| Tanggal | Platform | Kategori | Keterangan | Nominal (Rp) |

## Setup

### 1. Install & jalankan

```bash
npm install
cp .env.example .env
npm run dev
```

Secara default aplikasi berjalan **read-only** (membaca data publik dari Google Sheets via gviz API).

### 2. Aktifkan write (Create / Update / Delete)

1. Buka Google Sheet → **Extensions → Apps Script**
2. Salin isi file `google-apps-script/Code.gs`
3. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Salin URL deployment ke `.env`:

```env
VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec
```

5. Restart dev server

## Fitur

- Dashboard ringkasan (total, kategori terbesar, platform terbesar, rata-rata)
- Daftar pengeluaran dengan filter search, platform, kategori
- Tambah / edit / hapus pengeluaran (butuh Apps Script)
- Pilih tab bulan (November, Desember, Januari 26, dst.)
- Auto-sync dari Google Sheets setiap 30 detik
- Dark & Light mode

## Scripts

```bash
npm run dev      # development
npm run build    # production build
npm run preview  # preview build
```

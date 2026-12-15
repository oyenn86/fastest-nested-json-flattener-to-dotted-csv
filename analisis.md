# Analisis — Fastest Nested JSON Flattener to Dotted CSV

- Slug: `u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce`
- URL: https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce
- Hadiah: $2 (top 3: $1 / $0,60 / $0,40), **gratis** — `entryFeeUsd: null`, `entry_fee: null` terverifikasi via API 15 Des 2026.
- Deadline: 19 Des 2026 pukul 11:00 WIB (04:00 UTC). Diterbitkan 15 Des 2026 11:55 WIB, jadi sesi ini pasca-buka.
- Harness: program/v1, node22, metrik CPU time terkecil (net null-entry control), harus lolos semua hidden case.
- Kuota: maks 5 submit/hari.

## Spesifikasi

`main.mjs` membaca array JSON of objects dari `/input/<id>.in`, menulis CSV deterministik ke `/output/<id>.out` (contoh publik lewat stdin→stdout, jadi keduanya didukung):

- Objek bersarang diratakan dengan kunci titik (`a.b.c`).
- Array tetap string JSON kompak; null/missing jadi string kosong.
- Header = semua nama kolom unik, urut leksikografis; urutan baris = urutan input.
- Quote field berisi koma, tanda kutip, atau newline (RFC 4180, kutip digandakan).

## Keputusan desain (kecepatan)

1. `JSON.parse` native — parser JS tulisan tangan tidak akan mengalahkannya, dan semantik angka/boolean mengikuti oracle Node (`String(v)`, `true`/`false`).
2. Pohon `Map` per kunci: lookup kolom memakai kunci pendek per level, string dotted hanya dibangun sekali saat kolom pertama ditemukan. Ini menghindari konkatenasi + hashing string panjang untuk setiap leaf di setiap baris (bentuk baris biasanya berulang).
3. Node pohon bisa sekaligus punya indeks kolom dan anak — menangani kunci yang di satu baris berupa objek, di baris lain berupa leaf.
4. Nilai string/array di-escape CSV sekali saat flatten (regex satu pass), angka/boolean tidak pernah butuh quote; emisi tinggal `fill('')` + isi pasangan + `join(',')` per baris, satu `writeFileSync` di akhir.
5. Pasangan (kolom, nilai) disimpan di dua array datar + offset per baris; tabrakan nama dotted (`{"a.b":1}` vs `{"a":{"b":2}}`) menimpa sesuai urutan, sama seperti flatten berbasis dict.
6. `__proto__` aman karena kolom disimpan di `Map`, bukan objek biasa. Objek kosong bersarang tidak menghasilkan kolom. Array kosong `[]` menghasilkan header kosong (satu baris kosong).

## Risiko / yang belum pasti

- Format angka mengikuti JS (`1.0` → `1`); oracle house template node22, jadi ini pilihan paling konsisten.
- Field berisi `\r` saja ikut di-quote (RFC 4180 / perilaku csv QUOTE_MINIMAL).
- Nama repo GitHub di README masih tebakan (`fastest-nested-json-flattener-to-dotted-csv`, owner `oyenn86`) — sesuaikan badge saat repo dibuat sebelum submit.

import { BluetoothEscposPrinter } from '@vardrz/react-native-bluetooth-escpos-printer';

// ─── Konstanta Printer ────────────────────────────────────────────────────────
// 80mm thermal printer: 576 dots, ~48 karakter per baris (font A 12x24)
const W = 48;

// QR Code: pixel size bitmap — 200px optimal untuk 80mm thermal
const QR_PX = 200;
const QR_EC = BluetoothEscposPrinter.ERROR_CORRECTION?.L ?? 1;

// Shortcut align
const CENTER = BluetoothEscposPrinter.ALIGN.CENTER;
const LEFT   = BluetoothEscposPrinter.ALIGN.LEFT;

// ─── Dekoratif Garis ──────────────────────────────────────────────────────────
const LINE_DOUBLE = '='.repeat(W);
const LINE_SINGLE = '-'.repeat(W);
const LINE_STAR   = '*'.repeat(W);
const LINE_BLOCK  = '\u2588'.repeat(W); // █ solid block for strong visual separator

// ─── Helper Fungsi ────────────────────────────────────────────────────────────

/**
 * Set bold ON/OFF — library pakai setBlob (bukan typo, memang API-nya begitu)
 */
async function bold(on) {
  try { await BluetoothEscposPrinter.setBlob(on ? 1 : 0); } catch (_) {}
}

/**
 * Safe printText — hanya kirim opsi yang dikenali native module.
 * Opsi valid: encoding, codepage, widthtimes, heigthtimes, fonttype
 */
async function txt(text, opts = {}) {
  const o = {};
  if (opts.encoding   != null) o.encoding    = opts.encoding;
  if (opts.codepage   != null) o.codepage    = opts.codepage;
  if (opts.widthtimes != null) o.widthtimes  = opts.widthtimes;
  if (opts.heigthtimes != null) o.heigthtimes = opts.heigthtimes;
  if (opts.fonttype   != null) o.fonttype    = opts.fonttype;
  await BluetoothEscposPrinter.printText(text, o);
}

/**
 * Print kolom native — gunakan printColumn bawaan library untuk alignment rapi.
 * columnWidths: array lebar per kolom (total harus <= 48)
 * columnAligns: array align per kolom (0=left, 1=center, 2=right)
 * columnTexts:  array teks per kolom
 */
async function cols(widths, aligns, texts, opts = {}) {
  try {
    await BluetoothEscposPrinter.printColumn(widths, aligns, texts, opts);
  } catch (e) {
    // Fallback ke printText biasa kalau printColumn gagal
    const line = texts.join('  ');
    await txt(line + '\n', opts);
  }
}

/** Shortcut: align + print */
async function printCenter(text, opts = {}) {
  await BluetoothEscposPrinter.printerAlign(CENTER);
  await txt(text, opts);
}

async function printLeft(text, opts = {}) {
  await BluetoothEscposPrinter.printerAlign(LEFT);
  await txt(text, opts);
}

/** Feed baris kosong */
async function feed(lines = 1) {
  await txt('\n'.repeat(lines), {});
}

/** Safe QR print */
async function printQR(content) {
  if (!content) return;
  try {
    await BluetoothEscposPrinter.printerAlign(CENTER);
    await BluetoothEscposPrinter.printQRCode(content, QR_PX, QR_EC);
  } catch (e) {
    console.warn('[Print] QR error:', e);
    await printCenter('[QR gagal cetak]\n', {});
  }
}

/** Safe auto-cut */
async function cut() {
  try { await BluetoothEscposPrinter.cutOnePoint(); } catch (_) {}
}

/** Buat QR content dengan English keys untuk internasional */
function makeQrContent(fields) {
  return Object.entries(fields)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `${k}:${v}`)
    .join('|');
}

/**
 * Print section title bilingual — rapi & konsisten
 * Contoh: ── DETAIL ISI BOX / BOX CONTENTS ──
 */
async function printSectionTitle(titleId, titleEn) {
  await feed(1);
  await bold(true);
  await printCenter(`${titleId}\n`, {});
  await bold(false);
  await printCenter(`${titleEn}\n`, { fonttype: 1 });
  await printCenter(LINE_SINGLE + '\n', {});
}

/**
 * Print baris bilingual 2 kolom — label kiri, value kanan
 * labelId: "Berat Estimasi"
 * labelEn: "Est. Weight"
 * value: "1.40 kg"
 */
async function printBilingualRow(labelId, labelEn, value) {
  await BluetoothEscposPrinter.printerAlign(LEFT);
  await cols([26, 22], [0, 2], [labelId, value], {});
  await cols([26, 22], [0, 2], [labelEn, ''], { fonttype: 1 });
}

/**
 * Print baris info key:value (kebun, lokasi, dll)
 */
async function printInfoRow(labelId, labelEn, value) {
  await BluetoothEscposPrinter.printerAlign(LEFT);
  await cols([14, 34], [0, 0], [labelId, ': ' + value], {});
  await cols([14, 34], [0, 0], [labelEn, ''], { fonttype: 1 });
}

// ═══════════════════════════════════════════════════════════════════════════════
//  LABEL BOX — Cetak per box berisi banyak nanas
// ═══════════════════════════════════════════════════════════════════════════════

export async function printBoxLabel(box, session, gradeInfo, farmLocation) {
  const info      = gradeInfo[box.grade] ?? gradeInfo['A'];
  const items     = box.items || [];
  const totalKg   = items.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
  const totalRp   = items.reduce((s, i) => s + ((parseFloat(i.weight) || 1.4) * (info.price ?? 0)), 0);
  const tgl       = session?.sessionDate || new Date().toLocaleDateString('id-ID');
  const pengepul  = session?.collectorName || 'Petugas';

  // QR content dengan English keys
  const qr = makeQrContent({
    ID: box.id,
    Grade: box.grade,
    Quality: (info.labelEn || info.label).replace('Grade ' + box.grade + ' - ', ''),
    Qty: items.length,
    Weight: totalKg.toFixed(1) + 'kg',
    Destination: info.tujuanEn || info.tujuan,
    Farm: farmLocation.kebunEn || farmLocation.kebun,
  });

  // ── Init ──
  await BluetoothEscposPrinter.printerInit();

  // ┌─────────────────────────────────────────────────┐
  // │              HEADER SIGANAS                      │
  // └─────────────────────────────────────────────────┘
  await printCenter(LINE_STAR + '\n', {});
  await feed(1);
  await bold(true);
  await printCenter('SiGanas\n', { widthtimes: 2, heigthtimes: 2 });
  await bold(false);
  await printCenter('Sistem Grading Nanas Subang\n', {});
  await printCenter('Pineapple Grading System\n', { fonttype: 1 });
  await feed(1);
  await printCenter(tgl + '\n', {});
  await printCenter(LINE_STAR + '\n', {});
  await feed(1);

  // ┌─────────────────────────────────────────────────┐
  // │           BOX ID + GRADE (besar)                 │
  // └─────────────────────────────────────────────────┘
  await bold(true);
  await printCenter(box.id + '\n', { widthtimes: 2, heigthtimes: 2 });
  await feed(1);
  await printCenter(`[ GRADE ${box.grade} ]\n`, { widthtimes: 1, heigthtimes: 1 });
  await printCenter(info.label + '\n', {});
  await bold(false);
  await printCenter((info.labelEn || info.label) + '\n', { fonttype: 1 });
  await feed(1);
  await printCenter('Tujuan / Destination:\n', {});
  await bold(true);
  await printCenter(info.tujuan + '\n', {});
  await bold(false);
  await printCenter((info.tujuanEn || info.tujuan) + '\n', { fonttype: 1 });
  await printCenter(LINE_DOUBLE + '\n', {});

  // ┌─────────────────────────────────────────────────┐
  // │                  QR CODE                         │
  // └─────────────────────────────────────────────────┘
  await feed(1);
  await printQR(qr);
  await feed(1);
  await printCenter('Scan QR untuk verifikasi\n', {});
  await printCenter('Scan QR to verify\n', { fonttype: 1 });
  await printCenter(LINE_SINGLE + '\n', {});

  // ┌─────────────────────────────────────────────────┐
  // │              ISI BOX (tabel)                      │
  // └─────────────────────────────────────────────────┘
  await printSectionTitle('DETAIL ISI BOX', 'BOX CONTENTS');

  await printBilingualRow('Jumlah Buah', 'Quantity', items.length + ' pcs');
  await printBilingualRow('Estimasi Berat', 'Est. Weight', totalKg.toFixed(1) + ' kg');
  await printBilingualRow('Estimasi Nilai', 'Est. Value', 'Rp ' + Math.round(totalRp).toLocaleString('id-ID'));
  await printLeft(LINE_SINGLE + '\n', {});

  // ┌─────────────────────────────────────────────────┐
  // │              LOKASI & PENGEPUL                    │
  // └─────────────────────────────────────────────────┘
  await printSectionTitle('INFORMASI KEBUN', 'FARM INFORMATION');

  await printInfoRow('Kebun', 'Farm', farmLocation.kebun);
  await printInfoRow('Lokasi', 'Location', farmLocation.kecamatan + ', ' + farmLocation.kabupaten);
  await printInfoRow('Pengepul', 'Collector', pengepul);
  await printLeft(LINE_DOUBLE + '\n', {});

  // ┌─────────────────────────────────────────────────┐
  // │                  FOOTER                          │
  // └─────────────────────────────────────────────────┘
  await feed(1);
  await bold(true);
  await printCenter(farmLocation.kelompokTani + '\n', {});
  await bold(false);
  await printCenter((farmLocation.kelompokTaniEn || '') + '\n', { fonttype: 1 });
  await feed(1);
  await printCenter('Terima kasih - SiGanas v1\n', {});
  await printCenter('Thank you - SiGanas v1\n', { fonttype: 1 });
  await printCenter(LINE_STAR + '\n', {});

  await feed(3);
  await cut();
}

/**
 * Cetak semua label box sekaligus.
 */
export async function printAllBoxLabels(boxes, session, gradeInfo, farmLocation) {
  const active = (boxes || []).filter(b => (b.items || []).length > 0);
  if (active.length === 0) throw new Error('Tidak ada box berisi buah untuk dicetak.');

  for (const box of active) {
    await printBoxLabel(box, session, gradeInfo, farmLocation);
    await new Promise(r => setTimeout(r, 500));
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
//  LABEL PER NANAS — Cetak label individual (dari box)
// ═══════════════════════════════════════════════════════════════════════════════

export async function printPineappleLabel(item, box, session, gradeInfo, farmLocation) {
  const info     = gradeInfo[item.grade] ?? gradeInfo['A'];
  const tgl      = session?.sessionDate || new Date().toLocaleDateString('id-ID');
  const pengepul = session?.collectorName || 'Petugas';

  // QR content ringkas
  const qr = makeQrContent({
    ID: item.id,
    Grade: item.grade,
    Weight: item.weight,
    Box: box.id,
    Destination: info.tujuanEn || info.tujuan,
  });

  await BluetoothEscposPrinter.printerInit();

  // ── Header ringkas ──
  await printCenter(LINE_SINGLE + '\n', {});
  await bold(true);
  await printCenter('SiGanas\n', { widthtimes: 1, heigthtimes: 1 });
  await bold(false);
  await printCenter(tgl + '  |  ' + pengepul + '\n', {});
  await printCenter(LINE_SINGLE + '\n', {});

  // ── ID + Grade ──
  await feed(1);
  await bold(true);
  await printCenter(item.id + '\n', { widthtimes: 2, heigthtimes: 2 });
  await printCenter('GRADE ' + item.grade + '\n', { widthtimes: 1, heigthtimes: 1 });
  await bold(false);
  await printCenter(info.tujuan + '\n', {});
  await printCenter(LINE_SINGLE + '\n', {});

  // ── QR Code ──
  await printQR(qr);
  await feed(1);

  // ── Detail singkat ──
  await BluetoothEscposPrinter.printerAlign(LEFT);
  await cols([20, 28], [0, 0], ['Berat:', parseFloat(item.weight || 0).toFixed(1) + ' kg'], {});
  await cols([20, 28], [0, 0], ['Box:', box.id], {});
  await printLeft(LINE_SINGLE + '\n', {});

  await feed(2);
  await cut();
}

export async function printAllPineappleLabelsInBox(box, session, gradeInfo, farmLocation) {
  const items = box.items || [];
  if (items.length === 0) throw new Error(`Box ${box.id} tidak berisi nanas.`);
  for (const item of items) {
    await printPineappleLabel(item, box, session, gradeInfo, farmLocation);
    await new Promise(r => setTimeout(r, 400));
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
//  CETAK DARI RESULT SCREEN — 1 nanas langsung setelah scan AI
// ═══════════════════════════════════════════════════════════════════════════════

export async function printSinglePineappleEscPos(item, session, gradeInfo, farmLocation, boxId = null) {
  const info     = gradeInfo[item.grade] ?? gradeInfo['A'];
  const tgl      = session?.sessionDate || new Date().toLocaleDateString('id-ID');
  const jam      = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const pengepul = session?.collectorName || 'Petugas';
  const berat    = parseFloat(item.weight || 0).toFixed(1);
  const nilaiRp  = Math.round((info.price ?? 0) * parseFloat(item.weight || 0));

  // QR content ringkas
  const qr = makeQrContent({
    ID: item.id,
    Grade: item.grade,
    Weight: item.weight,
    Box: boxId || '-',
    Destination: info.tujuanEn || info.tujuan,
  });

  await BluetoothEscposPrinter.printerInit();

  // ── Header ──
  await printCenter(LINE_SINGLE + '\n', {});
  await bold(true);
  await printCenter('SiGanas\n', { widthtimes: 1, heigthtimes: 1 });
  await bold(false);
  await printCenter(tgl + '  ' + jam + ' WIB\n', {});
  await printCenter(LINE_SINGLE + '\n', {});

  // ── Grade besar ──
  await feed(1);
  await bold(true);
  await printCenter('GRADE ' + item.grade + '\n', { widthtimes: 2, heigthtimes: 2 });
  await bold(false);
  await printCenter(info.tujuan + '\n', {});
  await printCenter(LINE_SINGLE + '\n', {});

  // ── ID Nanas ──
  await bold(true);
  await printCenter(item.id + '\n', { widthtimes: 1, heigthtimes: 1 });
  await bold(false);
  await printCenter('Keyakinan AI: ' + (item.confidence ?? 0) + '%\n', {});

  // ── QR Code ──
  await printQR(qr);
  await feed(1);

  // ── Detail singkat ──
  await BluetoothEscposPrinter.printerAlign(LEFT);
  await cols([20, 28], [0, 0], ['Berat:', berat + ' kg'], {});
  await cols([20, 28], [0, 0], ['Harga/kg:', 'Rp ' + (info.price ?? 0).toLocaleString('id-ID')], {});
  await cols([20, 28], [0, 0], ['Est. Nilai:', 'Rp ' + nilaiRp.toLocaleString('id-ID')], {});
  if (boxId) {
    await cols([20, 28], [0, 0], ['Box:', boxId], {});
  }
  await cols([20, 28], [0, 0], ['Pengepul:', pengepul], {});
  await printLeft(LINE_SINGLE + '\n', {});

  await feed(2);
  await cut();
}

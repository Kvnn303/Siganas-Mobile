import * as Print from 'expo-print';

/**
 * Menghasilkan HTML untuk satu label box cetak — BILINGUAL (ID/EN).
 */
function generateBoxLabelHtml(box, gradeInfo, farmLocation, session) {
  const info = gradeInfo[box.grade] ?? gradeInfo['A'];
  const boxWeight = box.items.reduce((sum, item) => sum + (parseFloat(item.weight) || 0), 0);
  const boxNilai = box.items.reduce((s, i) => s + ((parseFloat(i.weight) || 1.4) * (info.price ?? 0)), 0);

  const qrData = JSON.stringify({
    id: box.id,
    grade: box.grade,
    quality: (info.labelEn || info.label).replace('Grade ' + box.grade + ' - ', ''),
    items: box.items.length,
    weight: boxWeight.toFixed(1),
    farm: farmLocation.kebunEn || farmLocation.kebun,
    destination: info.tujuanEn || info.tujuan,
  });

  // QR Code via Google Chart API (tidak butuh render native)
  const qrUrl = `https://chart.googleapis.com/chart?cht=qr&chs=200x200&chl=${encodeURIComponent(qrData)}&chco=${info.color.replace('#', '')}&chld=M|4`;

  // Warna grade untuk border/badge
  const gradeColor = info.color;
  const gradeColorLight = gradeColor + '22'; // ~13% opacity versi hex

  const sessionDate = session?.sessionDate || new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const collectorName = session?.collectorName || 'Petugas';

  return `
    <div class="label-page">
      <!-- Header -->
      <div class="header">
        <div class="header-left">
          <span class="brand-icon">🍍</span>
          <div>
            <div class="brand-name">SiGanas</div>
            <div class="brand-sub">Sistem Grading Nanas Subang</div>
            <div class="brand-sub-en">Pineapple Grading System — Subang, West Java</div>
          </div>
        </div>
        <div class="header-right">
          <div class="session-date">${sessionDate}</div>
          <div class="collector-name">Pengepul / Collector: ${collectorName}</div>
        </div>
      </div>

      <!-- Grade Badge -->
      <div class="grade-banner" style="background-color: ${gradeColor};">
        <div class="grade-left">
          <span class="grade-letter">GRADE ${box.grade}</span>
          <span class="grade-label">${info.label}</span>
        </div>
        <span class="grade-label-en">${info.labelEn || info.label}</span>
      </div>

      <!-- Box ID -->
      <div class="box-id-row">
        <div class="box-id">${box.id}</div>
        <div class="destination-group">
          <div class="destination-badge" style="color: ${gradeColor}; border-color: ${gradeColor};">
            ${info.tujuan}
          </div>
          <div class="destination-en" style="color: ${gradeColor};">${info.tujuanEn || info.tujuan}</div>
        </div>
      </div>

      <!-- QR + Detail Split -->
      <div class="content-row">
        <!-- QR Code -->
        <div class="qr-section" style="border-color: ${gradeColor};">
          <img src="${qrUrl}" alt="QR ${box.id}" class="qr-image" />
          <div class="qr-label">SCAN QR</div>
        </div>

        <!-- Detail Stats -->
        <div class="stats-section">
          <div class="stat-item">
            <div class="stat-icon">📦</div>
            <div>
              <div class="stat-value">${box.items.length}</div>
              <div class="stat-label">Jumlah Buah / Quantity</div>
            </div>
          </div>
          <div class="stat-divider"></div>
          <div class="stat-item">
            <div class="stat-icon">⚖️</div>
            <div>
              <div class="stat-value">${boxWeight.toFixed(1)} kg</div>
              <div class="stat-label">Est. Berat / Est. Weight</div>
            </div>
          </div>
          <div class="stat-divider"></div>
          <div class="stat-item">
            <div class="stat-icon">💰</div>
            <div>
              <div class="stat-value">Rp ${Math.round(boxNilai).toLocaleString('id-ID')}</div>
              <div class="stat-label">Est. Nilai / Est. Value</div>
            </div>
          </div>
          <div class="stat-divider"></div>
          <div class="stat-item">
            <div class="stat-icon">📍</div>
            <div>
              <div class="stat-value-sm">${farmLocation.kebun}</div>
              <div class="stat-label-en">${farmLocation.kebunEn || farmLocation.kebun}</div>
              <div class="stat-label">${farmLocation.kecamatan}, ${farmLocation.kabupaten}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- QR Info -->
      <div class="qr-info-box" style="background-color: ${gradeColorLight}; border-color: ${gradeColor};">
        <span class="qr-info-icon">ℹ️</span>
        <span class="qr-info-text">
          QR berisi: ID Box, Grade, Jumlah Buah, Berat, Tujuan &amp; Lokasi Kebun.<br/>
          <em>QR contains: Box ID, Grade, Quantity, Weight, Destination &amp; Farm Location.</em><br/>
          Dipindai oleh <strong>${info.tujuan.toLowerCase()}</strong> saat penerimaan.
        </span>
      </div>

      <!-- Footer -->
      <div class="footer">
        <div class="footer-left">
          <div class="koperasi">${farmLocation.kelompokTani}</div>
          <div class="koperasi-en">${farmLocation.kelompokTaniEn || ''}</div>
          <div class="koordinat">📌 ${farmLocation.koordinat} | ${farmLocation.ketinggian}</div>
        </div>
        <div class="footer-right">
          <div class="harga-acuan">Harga Acuan / Ref. Price</div>
          <div class="harga-value">Rp ${(info.price).toLocaleString('id-ID')}/kg</div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Fungsi utama: cetak semua label box dalam satu dokumen.
 * @param {Array} boxes - Array box dari session (hanya yg punya items > 0)
 * @param {Object} session - Session object (collectorName, sessionDate, dll)
 * @param {Object} farmLocation - FARM_LOCATION dari Theme
 * @param {Object} gradeInfo - GRADE_INFO dari Theme
 */
export async function printLabels(boxes, session, farmLocation, gradeInfo) {
  const activBoxes = boxes.filter(b => b.items.length > 0);

  if (activBoxes.length === 0) {
    throw new Error('Tidak ada box yang berisi buah untuk dicetak.');
  }

  const labelsHtml = activBoxes
    .map(box => generateBoxLabelHtml(box, gradeInfo, farmLocation, session))
    .join('');

  const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Label QR Box — SiGanas</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
          font-family: 'Arial', sans-serif;
          background: #f5f7fa;
          color: #2D3748;
        }

        .label-page {
          width: 210mm;
          min-height: 148mm;
          background: #ffffff;
          margin: 0 auto;
          padding: 18mm 16mm 14mm 16mm;
          page-break-after: always;
          border: 1px solid #e2e8f0;
        }

        /* Header */
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 12px;
          padding-bottom: 10px;
          border-bottom: 2px solid #0A5C36;
        }
        .header-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .brand-icon { font-size: 28px; }
        .brand-name { font-size: 22px; font-weight: 900; color: #0A5C36; }
        .brand-sub { font-size: 10px; color: #718096; margin-top: 2px; }
        .brand-sub-en { font-size: 9px; color: #a0aec0; font-style: italic; margin-top: 1px; }
        .header-right { text-align: right; }
        .session-date { font-size: 12px; font-weight: bold; color: #2D3748; }
        .collector-name { font-size: 11px; color: #718096; margin-top: 3px; }

        /* Grade Banner */
        .grade-banner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 16px;
          border-radius: 10px;
          margin-bottom: 12px;
          color: white;
        }
        .grade-left {
          display: flex;
          flex-direction: column;
        }
        .grade-letter {
          font-size: 26px;
          font-weight: 900;
          letter-spacing: 1px;
        }
        .grade-label {
          font-size: 13px;
          font-weight: 600;
          opacity: 0.9;
          margin-top: 2px;
        }
        .grade-label-en {
          font-size: 11px;
          font-weight: 600;
          opacity: 0.7;
          font-style: italic;
          text-align: right;
          align-self: center;
        }

        /* Box ID Row */
        .box-id-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 14px;
        }
        .box-id {
          font-size: 20px;
          font-weight: 900;
          color: #2D3748;
          letter-spacing: 0.5px;
        }
        .destination-group { text-align: right; }
        .destination-badge {
          font-size: 10px;
          font-weight: 800;
          border: 2px solid;
          border-radius: 20px;
          padding: 4px 12px;
          letter-spacing: 0.3px;
          display: inline-block;
        }
        .destination-en {
          font-size: 9px;
          font-weight: 600;
          font-style: italic;
          margin-top: 3px;
          opacity: 0.8;
        }

        /* Content Row (QR + Stats) */
        .content-row {
          display: flex;
          gap: 16px;
          margin-bottom: 14px;
        }

        /* QR Section */
        .qr-section {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          border: 2px solid;
          border-radius: 12px;
          padding: 12px;
          background: #fff;
          min-width: 150px;
        }
        .qr-image {
          width: 130px;
          height: 130px;
        }
        .qr-label {
          font-size: 9px;
          font-weight: 800;
          color: #718096;
          letter-spacing: 0.8px;
          margin-top: 6px;
        }

        /* Stats Section */
        .stats-section {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 0;
        }
        .stat-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 0;
        }
        .stat-divider {
          height: 1px;
          background: #EDF2F7;
        }
        .stat-icon { font-size: 18px; width: 28px; text-align: center; }
        .stat-value {
          font-size: 17px;
          font-weight: 900;
          color: #2D3748;
          line-height: 1.2;
        }
        .stat-value-sm {
          font-size: 13px;
          font-weight: 800;
          color: #2D3748;
          line-height: 1.3;
        }
        .stat-label {
          font-size: 10px;
          color: #718096;
          font-weight: 600;
          margin-top: 1px;
        }
        .stat-label-en {
          font-size: 9px;
          color: #a0aec0;
          font-style: italic;
          margin-top: 1px;
        }

        /* QR Info Box */
        .qr-info-box {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          border: 1.5px solid;
          border-radius: 8px;
          padding: 8px 12px;
          margin-bottom: 12px;
        }
        .qr-info-icon { font-size: 14px; flex-shrink: 0; }
        .qr-info-text {
          font-size: 10px;
          color: #4A5568;
          line-height: 1.6;
        }
        .qr-info-text em {
          color: #718096;
          font-size: 9px;
        }

        /* Footer */
        .footer {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          padding-top: 10px;
          border-top: 1px dashed #CBD5E0;
        }
        .koperasi {
          font-size: 11px;
          font-weight: 800;
          color: #0A5C36;
        }
        .koperasi-en {
          font-size: 9px;
          color: #718096;
          font-style: italic;
          margin-top: 1px;
        }
        .koordinat {
          font-size: 9px;
          color: #718096;
          margin-top: 3px;
        }
        .harga-acuan {
          font-size: 9px;
          font-weight: 600;
          color: #718096;
          text-align: right;
        }
        .harga-value {
          font-size: 13px;
          font-weight: 800;
          color: #2D3748;
          text-align: right;
          margin-top: 2px;
        }

        @media print {
          body { background: white; }
          .label-page { border: none; }
        }
      </style>
    </head>
    <body>
      ${labelsHtml}
    </body>
    </html>
  `;

  await Print.printAsync({ html });
}

// ───────────────────────────────────────────────────────────────────────────────
// LABEL PER NANAS (format stiker mini / A7) — BILINGUAL
// ───────────────────────────────────────────────────────────────────────────────

/**
 * Menghasilkan HTML label mini untuk SATU BUAH NANAS — BILINGUAL (ID/EN).
 * Format: stiker A7 (74x105mm), cocok untuk printer label 80mm.
 * QR berisi data sinkron dengan box (termasuk boxId sebagai referensi).
 */
function generatePineappleLabelHtml(item, box, gradeInfo, farmLocation, session) {
  const info       = gradeInfo[item.grade] ?? gradeInfo['A'];
  const gradeColor = info.color;
  const sessionDate = session?.sessionDate || new Date().toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
  const collectorName = session?.collectorName || 'Petugas';

  // Gunakan qrData yang ter-embed di item (sinkron dengan saat scan)
  // Fallback: regenerate dengan format yang sama
  const qrPayload = item.qrData ?? JSON.stringify({
    id:          item.id,
    grade:       item.grade,
    weight:      item.weight,
    boxId:       box.id,
    farm:        farmLocation.kebunEn || farmLocation.kebun,
    destination: info.tujuanEn || info.tujuan,
    collector:   collectorName,
    ts:          Date.now(),
  });

  const qrUrl = `https://chart.googleapis.com/chart?cht=qr&chs=160x160&chl=${encodeURIComponent(qrPayload)}&chco=${gradeColor.replace('#', '')}&chld=M|2`;
  const gradeColorLight = gradeColor + '22';

  return `
    <div class="pineapple-label">
      <!-- Top strip: grade color -->
      <div class="pn-grade-strip" style="background: ${gradeColor};">
        <div class="pn-grade-left">
          <span class="pn-grade-letter">GRADE ${item.grade}</span>
          <span class="pn-grade-label">${info.label.replace(`Grade ${item.grade} - `, '')}</span>
        </div>
        <span class="pn-grade-label-en">${(info.labelEn || info.label).replace(`Grade ${item.grade} - `, '')}</span>
      </div>

      <!-- ID Nanas -->
      <div class="pn-id-row">
        <div class="pn-id-left">
          <span class="pn-emoji">🍍</span>
          <span class="pn-id">${item.id}</span>
        </div>
        <span class="pn-tujuan-mini" style="color: ${gradeColor}; border-color: ${gradeColor};">${info.tujuanEn || info.tujuan}</span>
      </div>

      <!-- QR + Detail -->
      <div class="pn-body">
        <!-- QR Code -->
        <div class="pn-qr-wrap" style="border-color: ${gradeColor};">
          <img src="${qrUrl}" alt="QR ${item.id}" class="pn-qr-img" />
        </div>

        <!-- Detail kanan -->
        <div class="pn-details">
          <div class="pn-detail-row">
            <span class="pn-detail-icon">⚖️</span>
            <div>
              <div class="pn-detail-val">${parseFloat(item.weight || 0).toFixed(2)} kg</div>
              <div class="pn-detail-lbl">Est. Berat / Weight</div>
            </div>
          </div>
          <div class="pn-divider"></div>
          <div class="pn-detail-row">
            <span class="pn-detail-icon">📦</span>
            <div>
              <div class="pn-detail-val pn-detail-val-sm">${box.id}</div>
              <div class="pn-detail-lbl">Masuk Box / Box ID</div>
            </div>
          </div>
          <div class="pn-divider"></div>
          <div class="pn-detail-row">
            <span class="pn-detail-icon">📍</span>
            <div>
              <div class="pn-detail-val pn-detail-val-sm">${farmLocation.kebun}</div>
              <div class="pn-detail-lbl">${farmLocation.kecamatan}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Destination badge bilingual -->
      <div class="pn-dest-group">
        <div class="pn-dest" style="background: ${gradeColorLight}; border-color: ${gradeColor}; color: ${gradeColor};">
          ${info.tujuan}
        </div>
        <div class="pn-dest-en" style="color: ${gradeColor};">${info.tujuanEn || info.tujuan}</div>
      </div>

      <!-- Footer -->
      <div class="pn-footer">
        <span>${sessionDate} • ${collectorName}</span>
        <span>Scan QR to verify</span>
      </div>
    </div>
  `;
}

/**
 * Cetak label QR per nanas untuk semua item dalam satu box.
 * @param {Array}  items        - box.items (array nanas)
 * @param {Object} box          - { id, grade }
 * @param {Object} session      - { collectorName, sessionDate }
 * @param {Object} farmLocation - FARM_LOCATION
 * @param {Object} gradeInfo    - GRADE_INFO
 */
export async function printPineappleLabels(items, box, session, farmLocation, gradeInfo) {
  if (!items || items.length === 0) {
    throw new Error(`Box ${box.id} tidak berisi nanas.`);
  }

  const labelsHtml = items
    .map(item => generatePineappleLabelHtml(item, box, gradeInfo, farmLocation, session))
    .join('');

  const gradeColor = (gradeInfo[box.grade] ?? gradeInfo['A']).color;

  const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <title>Label Nanas — ${box.id} | SiGanas</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Arial, sans-serif; background: #f0f4f8; color: #2D3748; }

        /* Setiap label berukuran A7 (74x105mm) — 2 per baris */
        .pineapple-label {
          width: 74mm;
          min-height: 100mm;
          background: #fff;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          overflow: hidden;
          display: inline-block;
          vertical-align: top;
          margin: 4mm;
          page-break-inside: avoid;
        }

        /* Grade strip atas */
        .pn-grade-strip {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 5px 10px;
          color: #fff;
        }
        .pn-grade-left {
          display: flex;
          flex-direction: column;
        }
        .pn-grade-letter {
          font-size: 13px;
          font-weight: 900;
          letter-spacing: 0.5px;
        }
        .pn-grade-label {
          font-size: 9px;
          font-weight: 600;
          opacity: 0.9;
          margin-top: 1px;
        }
        .pn-grade-label-en {
          font-size: 8px;
          font-weight: 600;
          opacity: 0.7;
          font-style: italic;
          text-align: right;
          align-self: center;
        }

        /* ID Row */
        .pn-id-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 6px 10px 4px;
          border-bottom: 1px solid #edf2f7;
        }
        .pn-id-left {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .pn-emoji { font-size: 16px; }
        .pn-id {
          font-size: 15px;
          font-weight: 900;
          color: #1a202c;
          letter-spacing: 0.3px;
        }
        .pn-tujuan-mini {
          font-size: 6px;
          font-weight: 800;
          border: 1px solid;
          border-radius: 10px;
          padding: 2px 6px;
          letter-spacing: 0.3px;
          white-space: nowrap;
        }

        /* Body: QR + Detail */
        .pn-body {
          display: flex;
          gap: 0;
          padding: 8px 10px;
        }
        .pn-qr-wrap {
          border: 1.5px solid;
          border-radius: 6px;
          padding: 4px;
          margin-right: 10px;
          flex-shrink: 0;
          background: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .pn-qr-img {
          width: 80px;
          height: 80px;
          display: block;
        }

        /* Detail kanan */
        .pn-details {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        .pn-detail-row {
          display: flex;
          align-items: flex-start;
          gap: 5px;
          padding: 4px 0;
        }
        .pn-detail-icon { font-size: 12px; margin-top: 1px; }
        .pn-detail-val {
          font-size: 13px;
          font-weight: 900;
          color: #1a202c;
          line-height: 1.2;
        }
        .pn-detail-val-sm {
          font-size: 10px;
          font-weight: 800;
        }
        .pn-detail-lbl {
          font-size: 8px;
          color: #718096;
          font-weight: 600;
        }
        .pn-divider {
          height: 1px;
          background: #edf2f7;
          margin: 1px 0;
        }

        /* Destination badge bilingual */
        .pn-dest-group {
          text-align: center;
          margin: 0 10px 4px;
        }
        .pn-dest {
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.5px;
          border: 1.5px solid;
          border-radius: 20px;
          padding: 3px 8px;
          display: inline-block;
        }
        .pn-dest-en {
          font-size: 7px;
          font-weight: 600;
          font-style: italic;
          margin-top: 2px;
          opacity: 0.8;
        }

        /* Footer */
        .pn-footer {
          border-top: 1px dashed #cbd5e0;
          padding: 4px 10px;
          display: flex;
          justify-content: space-between;
          font-size: 7px;
          color: #a0aec0;
        }

        @media print {
          body { background: white; }
          .pineapple-label { border: none; }
        }
      </style>
    </head>
    <body style="padding: 4mm;">
      ${labelsHtml}
    </body>
    </html>
  `;

  await Print.printAsync({ html });
}

// ───────────────────────────────────────────────────────────────────────────────
// CETAK LABEL LANGSUNG DARI RESULT SCREEN (1 NANAS, BELUM MASUK BOX) — BILINGUAL
// ───────────────────────────────────────────────────────────────────────────────

/**
 * Cetak label QR untuk 1 nanas langsung dari halaman hasil analisis AI — BILINGUAL (ID/EN).
 * Dipanggil sebelum item disimpan ke box, sehingga boxId bersifat opsional.
 *
 * @param {Object} item         - Data nanas: { id, grade, weight, confidence, diameter, height, qrData }
 * @param {Object} session      - { collectorName, sessionDate }
 * @param {Object} farmLocation - FARM_LOCATION dari Theme
 * @param {Object} gradeInfo    - GRADE_INFO dari Theme
 * @param {string} [boxId]      - (opsional) ID box aktif, jika sudah diketahui
 */
export async function printSinglePineapple(item, session, farmLocation, gradeInfo, boxId = null) {
  const info            = gradeInfo[item.grade] ?? gradeInfo['A'];
  const gradeColor      = info.color;
  const gradeColorLight = gradeColor + '18';
  const sessionDate     = session?.sessionDate
    || new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const collectorName   = session?.collectorName || 'Petugas';
  const printTime       = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const estimatedValue  = Math.round((info.price ?? 0) * (parseFloat(item.weight) || 0));

  // Payload QR — dengan English keys
  const qrPayload = item.qrData ?? JSON.stringify({
    id:          item.id,
    grade:       item.grade,
    weight:      item.weight,
    boxId:       boxId,
    farm:        farmLocation.kebunEn || farmLocation.kebun,
    destination: info.tujuanEn || info.tujuan,
    collector:   collectorName,
    ts:          Date.now(),
  });

  // Primary: Google Chart API (online). Fallback: api.qrserver.com
  const qrPrimary  = `https://chart.googleapis.com/chart?cht=qr&chs=300x300&chl=${encodeURIComponent(qrPayload)}&chco=${gradeColor.replace('#', '')}&chld=H|2`;
  const qrFallback = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrPayload)}&color=${gradeColor.replace('#', '')}&format=png&ecc=H`;

  const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <title>Label ${item.id} — SiGanas</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
          font-family: 'Inter', Arial, sans-serif;
          background: #eef0f5;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding: 6mm;
          min-height: 100vh;
        }

        /* ── Kartu Label Utama ────────────────────────────── */
        .label {
          width: 80mm;
          background: #ffffff;
          border-radius: 6px;
          overflow: hidden;
          box-shadow: 0 2px 12px rgba(0,0,0,0.15);
          border: 1px solid #dde1e7;
        }

        /* ── Header: branding + grade ─────────────────────── */
        .header {
          background: ${gradeColor};
          padding: 0;
          position: relative;
          overflow: hidden;
        }
        .header-bg-circle {
          position: absolute;
          border-radius: 50%;
          background: rgba(255,255,255,0.08);
        }
        .header-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 12px 4px;
          position: relative;
          z-index: 1;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 5px;
        }
        .brand-logo { font-size: 18px; line-height: 1; }
        .brand-name {
          font-size: 15px;
          font-weight: 900;
          color: #fff;
          letter-spacing: -0.3px;
        }
        .brand-tagline {
          font-size: 7px;
          color: rgba(255,255,255,0.75);
          font-weight: 600;
          letter-spacing: 0.3px;
        }
        .brand-tagline-en {
          font-size: 6px;
          color: rgba(255,255,255,0.55);
          font-weight: 500;
          font-style: italic;
          letter-spacing: 0.2px;
        }
        .ai-badge {
          background: rgba(255,255,255,0.2);
          border: 1px solid rgba(255,255,255,0.4);
          border-radius: 20px;
          padding: 3px 8px;
          font-size: 9px;
          font-weight: 800;
          color: #fff;
          letter-spacing: 0.3px;
        }

        .header-grade-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 4px 12px 10px;
          position: relative;
          z-index: 1;
        }
        .grade-block {}
        .grade-label-small {
          font-size: 8px;
          font-weight: 700;
          color: rgba(255,255,255,0.7);
          letter-spacing: 1px;
          text-transform: uppercase;
          margin-bottom: 1px;
        }
        .grade-label-small-en {
          font-size: 7px;
          font-weight: 500;
          color: rgba(255,255,255,0.5);
          font-style: italic;
          margin-bottom: 2px;
        }
        .grade-letter {
          font-size: 36px;
          font-weight: 900;
          color: #fff;
          line-height: 1;
          letter-spacing: -1px;
        }
        .grade-name {
          font-size: 10px;
          font-weight: 700;
          color: rgba(255,255,255,0.9);
          margin-top: 2px;
        }
        .grade-name-en {
          font-size: 9px;
          font-weight: 500;
          color: rgba(255,255,255,0.6);
          font-style: italic;
          margin-top: 1px;
        }
        .confidence-ring {
          width: 56px;
          height: 56px;
          border-radius: 50%;
          background: rgba(0,0,0,0.2);
          border: 3px solid rgba(255,255,255,0.5);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }
        .confidence-val {
          font-size: 16px;
          font-weight: 900;
          color: #fff;
          line-height: 1;
        }
        .confidence-lbl {
          font-size: 6px;
          font-weight: 700;
          color: rgba(255,255,255,0.8);
          letter-spacing: 0.3px;
        }

        /* ── ID Bar ─────────────────────────────────────────── */
        .id-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 7px 12px;
          background: #f8fafc;
          border-bottom: 1px solid #edf2f7;
        }
        .id-left {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .id-icon { font-size: 14px; }
        .id-label {
          font-size: 7px;
          font-weight: 700;
          color: #718096;
          letter-spacing: 0.8px;
          text-transform: uppercase;
          display: block;
          margin-bottom: 1px;
        }
        .id-value {
          font-size: 14px;
          font-weight: 900;
          color: #1a202c;
          letter-spacing: 0.5px;
        }
        .tujuan-pill {
          font-size: 7px;
          font-weight: 800;
          color: ${gradeColor};
          border: 1.5px solid ${gradeColor};
          border-radius: 20px;
          padding: 2px 7px;
          letter-spacing: 0.3px;
          white-space: nowrap;
          text-align: center;
        }
        .tujuan-pill-en {
          font-size: 6px;
          font-weight: 600;
          color: ${gradeColor};
          font-style: italic;
          margin-top: 2px;
          text-align: center;
          opacity: 0.8;
        }

        /* ── Body: QR kiri + info kanan ─────────────────────── */
        .body {
          display: flex;
          gap: 0;
          padding: 10px 12px;
          align-items: flex-start;
        }

        /* QR Section */
        .qr-section {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
          margin-right: 12px;
          flex-shrink: 0;
        }
        .qr-frame {
          position: relative;
          padding: 6px;
          border: 2px solid ${gradeColor};
          border-radius: 8px;
          background: #fff;
        }
        /* Corner decorations seperti scanner frame */
        .qr-frame::before,
        .qr-frame::after {
          content: '';
          position: absolute;
          width: 10px;
          height: 10px;
          border-color: ${gradeColor};
          border-style: solid;
        }
        .qr-frame::before {
          top: -1px; left: -1px;
          border-width: 3px 0 0 3px;
          border-radius: 2px 0 0 0;
        }
        .qr-frame::after {
          bottom: -1px; right: -1px;
          border-width: 0 3px 3px 0;
          border-radius: 0 0 2px 0;
        }
        .qr-img {
          width: 110px;
          height: 110px;
          display: block;
        }
        .qr-scan-text {
          font-size: 7px;
          font-weight: 800;
          color: ${gradeColor};
          letter-spacing: 0.8px;
          text-transform: uppercase;
        }

        /* Info kanan */
        .info-section {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 0;
        }
        .info-row {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 6px 0;
          border-bottom: 1px solid #f0f4f8;
        }
        .info-row:last-child { border-bottom: none; }
        .info-icon-wrap {
          width: 26px;
          height: 26px;
          border-radius: 7px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          font-size: 13px;
        }
        .info-text {}
        .info-lbl {
          font-size: 7px;
          font-weight: 700;
          color: #a0aec0;
          letter-spacing: 0.5px;
          text-transform: uppercase;
        }
        .info-val {
          font-size: 13px;
          font-weight: 900;
          color: #1a202c;
          line-height: 1.2;
        }
        .info-val-sm {
          font-size: 10px;
          font-weight: 800;
          color: #1a202c;
        }

        /* ── Divider dengan label ──────────────────────────── */
        .section-divider {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 0 12px;
          margin-bottom: 4px;
        }
        .divider-line { flex: 1; height: 1px; background: #edf2f7; }
        .divider-text {
          font-size: 7px;
          font-weight: 700;
          color: #a0aec0;
          letter-spacing: 0.8px;
          text-transform: uppercase;
          text-align: center;
          line-height: 1.4;
        }

        /* ── Nilai Ekonomi bar ────────────────────────────── */
        .economy-bar {
          margin: 0 12px 8px;
          background: ${gradeColorLight};
          border: 1px solid ${gradeColor}44;
          border-radius: 8px;
          padding: 7px 10px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .economy-left {}
        .economy-label {
          font-size: 7px;
          font-weight: 700;
          color: ${gradeColor};
          letter-spacing: 0.5px;
          text-transform: uppercase;
          line-height: 1.4;
        }
        .economy-val {
          font-size: 15px;
          font-weight: 900;
          color: ${gradeColor};
          line-height: 1.2;
        }
        .economy-right { text-align: right; }
        .economy-per-kg {
          font-size: 7px;
          color: #718096;
          font-weight: 600;
          line-height: 1.4;
        }
        .economy-per-kg-val {
          font-size: 11px;
          font-weight: 800;
          color: #4a5568;
        }

        /* ── Lokasi ───────────────────────────────────────── */
        .location-row {
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 0 12px;
          margin-bottom: 8px;
        }
        .location-icon { font-size: 10px; }
        .location-text {
          font-size: 8px;
          color: #718096;
          font-weight: 600;
          flex: 1;
          line-height: 1.4;
        }
        .location-coord {
          font-size: 7px;
          color: #a0aec0;
        }

        /* ── Footer ──────────────────────────────────────── */
        .footer {
          background: #1a202c;
          padding: 6px 12px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .footer-left { }
        .footer-collector {
          font-size: 8px;
          font-weight: 700;
          color: #e2e8f0;
        }
        .footer-date {
          font-size: 7px;
          color: #718096;
          margin-top: 1px;
        }
        .footer-right { text-align: right; }
        .footer-system {
          font-size: 7px;
          color: #4a5568;
          font-weight: 600;
          letter-spacing: 0.3px;
          line-height: 1.4;
        }
        .footer-version {
          font-size: 6px;
          color: #2d3748;
          margin-top: 1px;
        }

        @media print {
          body { background: #fff; padding: 2mm; }
          .label { box-shadow: none; }
        }
      </style>
    </head>
    <body>
      <div class="label">

        <!-- ══ HEADER ══════════════════════════════════════════ -->
        <div class="header">
          <!-- Background circles -->
          <div class="header-bg-circle" style="width:80px;height:80px;top:-20px;right:-20px;"></div>
          <div class="header-bg-circle" style="width:50px;height:50px;top:10px;right:50px;"></div>

          <!-- Branding row -->
          <div class="header-top">
            <div class="brand">
              <span class="brand-logo">🍍</span>
              <div>
                <div class="brand-name">SiGanas</div>
                <div class="brand-tagline">Sistem Grading Nanas Subang</div>
                <div class="brand-tagline-en">Pineapple Grading System</div>
              </div>
            </div>
            <span class="ai-badge">YOLOv11 AI</span>
          </div>

          <!-- Grade + Confidence -->
          <div class="header-grade-row">
            <div class="grade-block">
              <div class="grade-label-small">Hasil Grading</div>
              <div class="grade-label-small-en">Grading Result</div>
              <div class="grade-letter">Grade ${item.grade}</div>
              <div class="grade-name">${info.label.replace(`Grade ${item.grade} - `, '')}</div>
              <div class="grade-name-en">${(info.labelEn || info.label).replace(`Grade ${item.grade} - `, '')}</div>
            </div>
            <div class="confidence-ring">
              <span class="confidence-val">${item.confidence ?? 0}%</span>
              <span class="confidence-lbl">AI</span>
            </div>
          </div>
        </div>

        <!-- ══ ID BAR ════════════════════════════════════════== -->
        <div class="id-bar">
          <div class="id-left">
            <span class="id-icon">🍍</span>
            <div>
              <span class="id-label">ID Nanas / Pineapple ID</span>
              <span class="id-value">${item.id}</span>
            </div>
          </div>
          <div>
            <div class="tujuan-pill">${info.tujuan}</div>
            <div class="tujuan-pill-en">${info.tujuanEn || info.tujuan}</div>
          </div>
        </div>

        <!-- ══ BODY: QR + INFO ════════════════════════════════ -->
        <div class="body">

          <!-- QR Code -->
          <div class="qr-section">
            <div class="qr-frame">
              <img
                src="${qrPrimary}"
                onerror="this.onerror=null;this.src='${qrFallback}'"
                alt="QR ${item.id}"
                class="qr-img"
              />
            </div>
            <span class="qr-scan-text">▶ Scan QR</span>
          </div>

          <!-- Detail Info Fisik -->
          <div class="info-section">
            <div class="info-row">
              <div class="info-icon-wrap" style="background:#FFF3CD;">⚖️</div>
              <div class="info-text">
                <div class="info-lbl">Berat Estimasi / Est. Weight</div>
                <div class="info-val">${parseFloat(item.weight || 0).toFixed(2)} kg</div>
              </div>
            </div>
            <div class="info-row">
              <div class="info-icon-wrap" style="background:#E3F2FD;">📏</div>
              <div class="info-text">
                <div class="info-lbl">Diameter</div>
                <div class="info-val">${item.diameter ?? '-'} cm</div>
              </div>
            </div>
            <div class="info-row">
              <div class="info-icon-wrap" style="background:#E8F5E9;">📐</div>
              <div class="info-text">
                <div class="info-lbl">Tinggi / Height</div>
                <div class="info-val">${item.height ?? '-'} cm</div>
              </div>
            </div>
            ${boxId ? `
            <div class="info-row">
              <div class="info-icon-wrap" style="background:#F3E5F5;">📦</div>
              <div class="info-text">
                <div class="info-lbl">Masuk Box / Box ID</div>
                <div class="info-val-sm">${boxId}</div>
              </div>
            </div>` : ''}
          </div>
        </div>

        <!-- ══ NILAI EKONOMI ══════════════════════════════════ -->
        <div class="section-divider">
          <div class="divider-line"></div>
          <span class="divider-text">Estimasi Nilai<br/>Estimated Value</span>
          <div class="divider-line"></div>
        </div>
        <div class="economy-bar">
          <div class="economy-left">
            <div class="economy-label">Est. Nilai Nanas<br/>Est. Pineapple Value</div>
            <div class="economy-val">Rp ${estimatedValue.toLocaleString('id-ID')}</div>
          </div>
          <div class="economy-right">
            <div class="economy-per-kg">Harga / kg<br/>Price / kg</div>
            <div class="economy-per-kg-val">Rp ${(info.price ?? 0).toLocaleString('id-ID')}</div>
          </div>
        </div>

        <!-- ══ LOKASI ══════════════════════════════════════════ -->
        <div class="location-row">
          <span class="location-icon">📍</span>
          <span class="location-text">
            ${farmLocation.kebun} · ${farmLocation.kecamatan}, ${farmLocation.kabupaten}<br/>
            <em style="color:#a0aec0;font-size:7px;">${farmLocation.kebunEn || farmLocation.kebun} · ${farmLocation.provinsiEn || farmLocation.provinsi}</em>
          </span>
          <span class="location-coord">${farmLocation.ketinggian}</span>
        </div>

        <!-- ══ FOOTER ══════════════════════════════════════════ -->
        <div class="footer">
          <div class="footer-left">
            <div class="footer-collector">👤 ${collectorName}</div>
            <div class="footer-date">${sessionDate} · ${printTime} WIB</div>
          </div>
          <div class="footer-right">
            <div class="footer-system">${farmLocation.kelompokTani}<br/><em style="font-size:6px;color:#4a5568;">${farmLocation.kelompokTaniEn || ''}</em></div>
            <div class="footer-version">SiGanas v1 — Prototype</div>
          </div>
        </div>

      </div>
    </body>
    </html>
  `;

  await Print.printAsync({ html });
}
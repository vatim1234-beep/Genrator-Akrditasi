import { GeneratedEvidencePackage, MadrasahProfile } from '../types/accreditation';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function downloadDocumentAsWord(
  doc: GeneratedEvidencePackage,
  profile: MadrasahProfile
) {
  const headerAgency =
    profile.status === 'Negeri'
      ? `KEMENTERIAN AGAMA REPUBLIK INDONESIA`
      : profile.namaYayasan.toUpperCase() || 'YAYASAN PENDIDIKAN ISLAM';

  const sectionsHtml = doc.bagianDokumen
    .map((bagian) => {
      const paragrafHtml = (bagian.isiParagraf ?? [])
        .map((p) => `<p style="margin:6pt 0;text-align:justify;">${escapeHtml(p)}</p>`)
        .join('');

      const poinHtml =
        bagian.poin && bagian.poin.length > 0
          ? `<ol style="margin:6pt 0 8pt 18pt;padding-left:10pt;">${bagian.poin
              .map((item) => `<li style="margin-bottom:4pt;text-align:justify;">${escapeHtml(item)}</li>`)
              .join('')}</ol>`
          : '';

      let tableHtml = '';
      if (bagian.tabel && bagian.tabel.kolom.length > 0) {
        const ths = bagian.tabel.kolom
          .map(
            (col) =>
              `<th style="border:1px solid #1e293b;background:#f1f5f9;padding:5pt 6pt;text-align:left;font-size:10pt;">${escapeHtml(col)}</th>`
          )
          .join('');
        const trs = bagian.tabel.baris
          .map(
            (row) =>
              `<tr>${row
                .map(
                  (cell) =>
                    `<td style="border:1px solid #1e293b;padding:5pt 6pt;vertical-align:top;font-size:10pt;">${escapeHtml(cell)}</td>`
                )
                .join('')}</tr>`
          )
          .join('');
        tableHtml = `<table style="width:100%;border-collapse:collapse;margin:8pt 0 12pt 0;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
      }

      return `
        <div style="margin-top:12pt;">
          <h3 style="font-size:11pt;font-weight:bold;margin:0 0 4pt 0;">${escapeHtml(bagian.judulBagian)}</h3>
          ${paragrafHtml}
          ${poinHtml}
          ${tableHtml}
        </div>
      `;
    })
    .join('');

  const htmlContent = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(doc.judulDokumen)}</title>
<style>
  @page { size: A4; margin: 2cm 2.2cm 2cm 2.2cm; }
  body { font-family: "Times New Roman", Times, serif; font-size: 11.5pt; color: #000000; line-height: 1.45; }
</style>
</head>
<body>
  <div style="text-align:center;border-bottom:3px double #000;padding-bottom:8pt;margin-bottom:14pt;">
    <div style="font-size:11pt;font-weight:bold;letter-spacing:0.5pt;">${escapeHtml(headerAgency)}</div>
    <div style="font-size:14pt;font-weight:bold;margin-top:2pt;">${escapeHtml(profile.namaMadrasah.toUpperCase())}</div>
    <div style="font-size:9.5pt;margin-top:2pt;">NSM: ${escapeHtml(profile.nsm)} &nbsp;|&nbsp; NPSN: ${escapeHtml(profile.npsn)} &nbsp;|&nbsp; Status: ${escapeHtml(profile.jenjang)} ${escapeHtml(profile.status)}</div>
    <div style="font-size:9.5pt;">${escapeHtml(profile.alamat)}, ${escapeHtml(profile.kabupatenKota)}, ${escapeHtml(profile.provinsi)}</div>
    <div style="font-size:9pt;">Telp: ${escapeHtml(profile.telepon)} &nbsp;|&nbsp; Email: ${escapeHtml(profile.email)}</div>
  </div>

  <div style="text-align:center;margin-bottom:14pt;">
    <div style="font-size:12pt;font-weight:bold;text-decoration:underline;">${escapeHtml(doc.judulDokumen.toUpperCase())}</div>
    <div style="font-size:10.5pt;margin-top:2pt;">Nomor: ${escapeHtml(doc.nomorSurat)}</div>
  </div>

  <p style="text-align:justify;margin-bottom:10pt;">${escapeHtml(doc.pembukaDokumen)}</p>

  ${sectionsHtml}

  <p style="text-align:justify;margin-top:12pt;">${escapeHtml(doc.penutupDokumen)}</p>

  <table style="width:100%;border:none;margin-top:24pt;">
    <tr>
      <td style="width:55%;border:none;"></td>
      <td style="width:45%;border:none;text-align:left;vertical-align:top;">
        <div>Ditetapkan di: ${escapeHtml(profile.kabupatenKota)}</div>
        <div>Pada tanggal: ${escapeHtml(doc.tanggalDokumen)}</div>
        <div style="margin-top:4pt;font-weight:bold;">${escapeHtml(doc.penandaTanganJabatan)},</div>
        <div style="height:48pt;"></div>
        <div style="font-weight:bold;text-decoration:underline;">${escapeHtml(profile.kepalaMadrasah)}</div>
        <div>NIP. ${escapeHtml(profile.nipKepala || '-')}</div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', htmlContent], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFilename = `${doc.butirId}_${doc.kategoriDokumen}_${doc.judulDokumen}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .slice(0, 64);
  a.href = url;
  a.download = `${safeFilename}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

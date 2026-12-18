import { Check, Copy, Download, Edit3, Printer } from 'lucide-react';
import { useState } from 'react';
import { GeneratedEvidencePackage, MadrasahProfile } from '../types/accreditation';
import { downloadDocumentAsWord } from '../utils/exportWord';

interface DocumentPrintPreviewProps {
  doc: GeneratedEvidencePackage;
  profile: MadrasahProfile;
  onUpdateDocument: (updated: GeneratedEvidencePackage) => void;
}

export function DocumentPrintPreview({
  doc,
  profile,
  onUpdateDocument,
}: DocumentPrintPreviewProps) {
  const [copiedSispena, setCopiedSispena] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const handleCopySispena = async () => {
    try {
      await navigator.clipboard.writeText(doc.narasiSispena);
      setCopiedSispena(true);
      setTimeout(() => setCopiedSispena(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const headerAgency =
    profile.status === 'Negeri'
      ? 'KEMENTERIAN AGAMA REPUBLIK INDONESIA'
      : profile.namaYayasan.toUpperCase() || 'YAYASAN PENDIDIKAN ISLAM';

  return (
    <div className="space-y-6">
      {/* Action Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600">
          <span className="font-semibold text-slate-900">{doc.kategoriDokumen}</span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{doc.nomorSurat}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              isEditing
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{isEditing ? 'Selesai Sunting' : 'Sunting Naskah'}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadDocumentAsWord(doc, profile)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Word (.doc)</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </div>

      {/* Sispena Narrative Card */}
      <section className="no-print bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Narasi Isian Sispena BAN-PDM 2026 (Siap Tempel)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Draf deskripsi kinerja madrasah merujuk langsung kriteria butir dan dokumen bukti fisik.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopySispena}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {copiedSispena ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSispena ? 'Tersalin' : 'Salin Narasi'}</span>
          </button>
        </div>

        {isEditing ? (
          <textarea
            rows={6}
            value={doc.narasiSispena}
            onChange={(e) => onUpdateDocument({ ...doc, narasiSispena: e.target.value })}
            className="w-full px-3 py-2 text-sm text-slate-800 border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700 leading-relaxed"
          />
        ) : (
          <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 p-4 rounded-md border border-slate-200">
            {doc.narasiSispena}
          </div>
        )}

        {doc.daftarChecklistBukti.length > 0 && (
          <div className="pt-2">
            <div className="text-xs font-semibold text-slate-700 mb-1.5">
              Lampiran Pendukung yang Disarankan Saat Unggah ke Sispena:
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
              {doc.daftarChecklistBukti.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-emerald-700 font-semibold">{idx + 1}.</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Official A4 Print Sheet */}
      <article className="print-only-sheet doc-sheet bg-white border border-slate-300 rounded-sm p-8 sm:p-12 max-w-[210mm] mx-auto shadow-xs">
        {/* Kop Surat Resmi */}
        <header className="text-center border-b-4 border-double border-slate-900 pb-4 mb-6">
          <div className="text-xs sm:text-sm font-bold tracking-wide uppercase">
            {headerAgency}
          </div>
          <div className="text-lg sm:text-xl font-bold uppercase mt-0.5">
            {profile.namaMadrasah}
          </div>
          <div className="text-xs mt-1">
            NSM: {profile.nsm} · NPSN: {profile.npsn} · Status: {profile.jenjang} {profile.status}
          </div>
          <div className="text-xs">
            {profile.alamat}, {profile.kabupatenKota}, {profile.provinsi}
          </div>
          <div className="text-[11px] text-slate-700">
            Telp: {profile.telepon} · Email: {profile.email}
          </div>
        </header>

        {/* Judul & Nomor Surat */}
        <div className="text-center mb-6">
          {isEditing ? (
            <div className="space-y-2 max-w-xl mx-auto">
              <input
                type="text"
                value={doc.judulDokumen}
                onChange={(e) => onUpdateDocument({ ...doc, judulDokumen: e.target.value })}
                className="w-full text-center font-bold uppercase text-base border border-slate-300 rounded px-2 py-1"
              />
              <input
                type="text"
                value={doc.nomorSurat}
                onChange={(e) => onUpdateDocument({ ...doc, nomorSurat: e.target.value })}
                className="w-full text-center text-sm border border-slate-300 rounded px-2 py-1"
              />
            </div>
          ) : (
            <>
              <h2 className="text-base sm:text-lg font-bold uppercase underline underline-offset-4">
                {doc.judulDokumen}
              </h2>
              <div className="text-sm mt-1">Nomor: {doc.nomorSurat}</div>
            </>
          )}
        </div>

        {/* Pembuka */}
        {isEditing ? (
          <textarea
            rows={3}
            value={doc.pembukaDokumen}
            onChange={(e) => onUpdateDocument({ ...doc, pembukaDokumen: e.target.value })}
            className="w-full text-sm border border-slate-300 rounded p-2 mb-4"
          />
        ) : (
          <p className="text-sm sm:text-[15px] text-justify mb-5">{doc.pembukaDokumen}</p>
        )}

        {/* Bagian-bagian Dokumen */}
        <div className="space-y-5">
          {doc.bagianDokumen.map((bagian, idx) => (
            <section key={idx} className="space-y-2">
              <h3 className="text-sm sm:text-[15px] font-bold text-slate-950">
                {bagian.judulBagian}
              </h3>

              {bagian.isiParagraf &&
                bagian.isiParagraf.map((p, pIdx) =>
                  isEditing ? (
                    <textarea
                      key={pIdx}
                      rows={2}
                      value={p}
                      onChange={(e) => {
                        const updatedSections = [...doc.bagianDokumen];
                        const updatedParas = [...(updatedSections[idx].isiParagraf ?? [])];
                        updatedParas[pIdx] = e.target.value;
                        updatedSections[idx] = { ...updatedSections[idx], isiParagraf: updatedParas };
                        onUpdateDocument({ ...doc, bagianDokumen: updatedSections });
                      }}
                      className="w-full text-sm border border-slate-300 rounded p-2"
                    />
                  ) : (
                    <p key={pIdx} className="text-sm sm:text-[15px] text-justify">
                      {p}
                    </p>
                  )
                )}

              {bagian.poin && bagian.poin.length > 0 && (
                <ol className="list-decimal pl-5 space-y-1 text-sm sm:text-[15px] text-justify">
                  {bagian.poin.map((pt, ptIdx) => (
                    <li key={ptIdx}>{pt}</li>
                  ))}
                </ol>
              )}

              {bagian.tabel && bagian.tabel.kolom.length > 0 && (
                <div className="overflow-x-auto">
                  <table>
                    <thead>
                      <tr>
                        {bagian.tabel.kolom.map((col, cIdx) => (
                          <th key={cIdx}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {bagian.tabel.baris.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cellIdx) => (
                            <td key={cellIdx}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Penutup */}
        {isEditing ? (
          <textarea
            rows={2}
            value={doc.penutupDokumen}
            onChange={(e) => onUpdateDocument({ ...doc, penutupDokumen: e.target.value })}
            className="w-full text-sm border border-slate-300 rounded p-2 mt-5"
          />
        ) : (
          <p className="text-sm sm:text-[15px] text-justify mt-6">{doc.penutupDokumen}</p>
        )}

        {/* Blok Tanda Tangan */}
        <div className="mt-10 flex justify-end">
          <div className="w-72 text-sm">
            <div>Ditetapkan di: {profile.kabupatenKota}</div>
            <div>Pada tanggal: {doc.tanggalDokumen}</div>
            <div className="font-bold mt-1">{doc.penandaTanganJabatan},</div>
            <div className="h-16" />
            <div className="font-bold underline">{profile.kepalaMadrasah}</div>
            <div>NIP. {profile.nipKepala || '-'}</div>
          </div>
        </div>
      </article>
    </div>
  );
}

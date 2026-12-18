import {
  AlertCircle,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FilePlus2,
  Loader2,
  Printer,
  Sparkles,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { calculateButir44Metrics, INSTRUMENT_BUTIR } from '../data/instrument2026';
import {
  Butir44Data,
  CriterionAssessment,
  CriterionStatus,
  DocumentCategory,
  GeneratedEvidencePackage,
  InstrumentButir,
  InstrumentKomponen,
  MadrasahProfile,
} from '../types/accreditation';
import { computeButirScore } from '../utils/scoring';
import {
  sanitizePlainText,
  sanitizeSections,
  tryParseExternalJson,
} from '../utils/jsonSanitizer';
import { DocumentPrintPreview } from './DocumentPrintPreview';

export type WorkspaceTab = 'eds' | 'generator' | 'preview';

interface ButirWorkspaceProps {
  butir: InstrumentButir;
  komponen: InstrumentKomponen;
  profile: MadrasahProfile;
  butirAssessments: Record<string, CriterionAssessment>;
  butir44Data: Butir44Data;
  documentsForButir: GeneratedEvidencePackage[];
  activeTab: WorkspaceTab;
  activeDocId: string | null;
  onChangeTab: (tab: WorkspaceTab) => void;
  onSelectDocId: (docId: string) => void;
  onUpdateCriterion: (criterionKode: string, assessment: CriterionAssessment) => void;
  onMarkAllTerpenuhi: () => void;
  onSaveGeneratedDoc: (doc: GeneratedEvidencePackage) => void;
  onUpdateDocument: (doc: GeneratedEvidencePackage) => void;
  onSelectButir: (butirId: string) => void;
  onOpenCalculator44: () => void;
}

function getDocCodePrefix(kategori: DocumentCategory, butirId: string, jenjang: string): string {
  const code = butirId.replace('.', '');
  switch (kategori) {
    case 'Modul Ajar / RPP':
      return `MA-${butirId}/${jenjang}.01/KUR/07/2026`;
    case 'LKPD / Bahan Ajar':
      return `LKPD-${butirId}/${jenjang}.01/KUR/07/2026`;
    case 'Jurnal Guru':
      return `JRN-${butirId}/${jenjang}.01/KBM/07/2026`;
    case 'Instrumen & Rubrik':
      return `INS-${butirId}/${jenjang}.01/EV/07/2026`;
    case 'SOP':
      return `SOP-${code}/${jenjang}.01/OT.01/07/2026`;
    case 'Dokumen Kebijakan':
      return `KBJ-${code}/${jenjang}.01/OT.00/07/2026`;
    case 'Dokumen Kurikulum':
      return `KOM-${code}/${jenjang}.01/PP.00/07/2026`;
    case 'Dokumen Anggaran':
      return `RKAM-${code}/${jenjang}.01/KU.01/07/2026`;
    case 'Inventaris & Sarpras':
      return `SAR-${code}/${jenjang}.01/PL.01/07/2026`;
    case 'Naskah MoU':
      return `MOU-${code}/${jenjang}.01/HM.01/07/2026`;
    case 'Jurnal & Catatan Layanan':
      return `LAY-${code}/${jenjang}.01/KS.02/07/2026`;
    case 'Portofolio & Prestasi':
      return `POR-${code}/${jenjang}.01/KS.03/07/2026`;
    case 'Laporan & Rekap Data':
      return `LAP-${code}/${jenjang}.01/PM.01/07/2026`;
    case 'Berita Acara':
      return `BA-${code}/${jenjang}.01/OT.02/07/2026`;
    case 'Program Kerja':
      return `PRG-${code}/${jenjang}.01/PP.01/07/2026`;
    default:
      return `0${code}/${jenjang}.01/PP.00/07/2026`;
  }
}

function getKonteksPlaceholder(komponenId: number): string {
  switch (komponenId) {
    case 1:
      return 'Misal: Mapel IPA/Fiqih Kelas VIII atau XI, materi pokok, metode diferensiasi, pembiasaan akhlak/KSE, atau kondisi belajar murid di kelas...';
    case 2:
      return 'Misal: Nama Waka Kurikulum/Sarpras/Bendahara, alokasi dana BOS/Yayasan, mitra Puskesmas/DUDI, atau temuan Rapor Pendidikan & EDM madrasah...';
    case 3:
      return 'Misal: Nama koordinator TPPK/BK/UKS/SPAB, jadwal simulasi bencana bersama BPBD, kanal aduan QR/kotak BK, atau mitra Puskesmas setempat...';
    case 4:
      return 'Misal: Skor capaian literasi/numerasi ANBK & AM 2 tahun terakhir, jumlah peserta didik per rombel, program tahfidz/KIR, atau ajang prestasi unggulan...';
    default:
      return 'Tuliskan program khas, nama pejabat/guru terkait, atau kondisi nyata madrasah...';
  }
}

export function ButirWorkspace({
  butir,
  komponen,
  profile,
  butirAssessments,
  butir44Data,
  documentsForButir,
  activeTab,
  activeDocId,
  onChangeTab,
  onSelectDocId,
  onUpdateCriterion,
  onMarkAllTerpenuhi,
  onSaveGeneratedDoc,
  onUpdateDocument,
  onSelectButir,
  onOpenCalculator44,
}: ButirWorkspaceProps) {
  const defaultPreset = butir.dokumenDisarankan[0];
  const initialCat = defaultPreset?.kategori ?? butir.kategoriTersedia[0] ?? 'SK';
  const [kategori, setKategori] = useState<DocumentCategory>(initialCat);
  const [topikDokumen, setTopikDokumen] = useState<string>(defaultPreset?.judul ?? '');
  const [nomorSuratAwal, setNomorSuratAwal] = useState<string>(
    getDocCodePrefix(initialCat, butir.id, profile.jenjang)
  );
  const [tanggalDokumen, setTanggalDokumen] = useState<string>('14 Juli 2026');
  const [konteksTambahan, setKonteksTambahan] = useState<string>('');
  const [showAllKomponenCats, setShowAllKomponenCats] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [promptModalOpen, setPromptModalOpen] = useState<boolean>(false);
  const [generatedPromptJson, setGeneratedPromptJson] = useState<string>('');
  const [importedJsonInput, setImportedJsonInput] = useState<string>('');
  const [importJsonError, setImportJsonError] = useState<string | null>(null);

  useEffect(() => {
    const preset = butir.dokumenDisarankan[0];
    const nextCat = preset?.kategori ?? butir.kategoriTersedia[0] ?? 'SK';
    setKategori(nextCat);
    setTopikDokumen(preset?.judul ?? `${butir.judul} (${butir.kode})`);
    setNomorSuratAwal(getDocCodePrefix(nextCat, butir.id, profile.jenjang));
    setShowAllKomponenCats(false);
    setErrorMsg(null);
  }, [butir.id, butir.judul, butir.kode, butir.dokumenDisarankan, butir.kategoriTersedia, profile.jenjang]);

  const score = computeButirScore(butir, butirAssessments, butir44Data);
  const currentIndex = INSTRUMENT_BUTIR.findIndex((b) => b.id === butir.id);
  const prevButir = currentIndex > 0 ? INSTRUMENT_BUTIR[currentIndex - 1] : null;
  const nextButir =
    currentIndex < INSTRUMENT_BUTIR.length - 1 ? INSTRUMENT_BUTIR[currentIndex + 1] : null;

  const selectedDoc =
    documentsForButir.find((d) => d.id === activeDocId) ?? documentsForButir[0] ?? null;

  const handleSelectKategori = (nextCat: DocumentCategory) => {
    setKategori(nextCat);
    setNomorSuratAwal(getDocCodePrefix(nextCat, butir.id, profile.jenjang));
    const matchingPreset = butir.dokumenDisarankan.find((p) => p.kategori === nextCat);
    if (matchingPreset) {
      setTopikDokumen(matchingPreset.judul);
    } else {
      setTopikDokumen(`${nextCat} ${butir.judul}`);
    }
  };

  const buildPromptPayload = () => {
    const butir44Metrics = butir.id === '4.4' ? calculateButir44Metrics(butir44Data) : null;
    const kriteriaListText = butir.kriteria
      .map(
        (k) =>
          `- [${k.kode}] ${k.judul}: ${k.deskripsi}` +
          (butirAssessments[k.kode]?.status
            ? ` (Status EDS: ${butirAssessments[k.kode].status.toUpperCase()})`
            : '') +
          (butirAssessments[k.kode]?.catatan
            ? ` | Catatan Kondisi Madrasah: ${butirAssessments[k.kode].catatan}`
            : '')
      )
      .join('\n');

    const butir44Section =
      butir.id === '4.4' && butir44Metrics
        ? `\nDATA KALKULATOR RESMI BUTIR 4.4:\n- Total Murid Sasaran: ${butir44Data.totalMuridPeriode} murid\n- Jumlah Murid Unik dengan Minimal 1 Bukti: ${butir44Data.jumlahMuridUnikDenganBukti} murid\n- Persentase Capaian: ${butir44Metrics.persentase.toFixed(2)}% -> ${butir44Metrics.labelTingkat}\n`
        : '';

    return {
      instruksiSistem: `Anda adalah Asisten Ahli Akreditasi Satuan Pendidikan (BAN-PDM) Tahun 2026 khusus jenjang MTs dan MA di bawah Kementerian Agama RI. Tugas Anda menyusun dokumen bukti fisik bertipe "${kategori}" beserta narasi Sispena 2026 dalam struktur JSON valid dengan kunci: "judulDokumen", "nomorSurat", "tanggalDokumen", "narasiSispena" (3-4 paragraf padat), "pembukaDokumen", "bagianDokumen" (array berisi "judulBagian", "isiParagraf", "poin", dan "tabel" dengan "kolom" dan "baris"), "penutupDokumen", "daftarChecklistBukti" (array 4-6 poin), dan "penandaTanganJabatan". ATURAN KETAT: (1) Murni JSON (Raw JSON Only): Keluarkan HANYA objek JSON valid tanpa teks pembuka, teks penutup, penjelasan tambahan, atau pembungkus blok kode Markdown (\`\`\`json / \`\`\`). (2) Pembersihan Karakter: Dilarang menyertakan simbol Markdown (*, #, _, \`, ~), emoji, tag HTML, atau escape character \\t dan \\n yang merusak tampilan teks di dalam nilai JSON. (3) Bahasa Baku dan Rapi (EYD V / PUEBI): Gunakan bahasa Indonesia formal, baku, ejaan tepat, kapitalisasi dan tanda baca resmi tata naskah dinas. (4) Validitas Struktur: Seluruh key dan nilai string wajib memakai kutip ganda (") tanpa trailing comma sehingga langsung siap di-parse oleh JSON.parse().`,
      profilMadrasah: {
        namaMadrasah: profile.namaMadrasah,
        jenjang: profile.jenjang,
        status: profile.status,
        nsm: profile.nsm,
        npsn: profile.npsn,
        alamat: `${profile.alamat}, ${profile.kabupatenKota}, ${profile.provinsi}`,
        kepalaMadrasah: profile.kepalaMadrasah,
        nipKepala: profile.nipKepala || '-',
      },
      instrumenButir: {
        komponen: `${komponen.kode}: ${komponen.judul}`,
        kode: butir.kode,
        judul: butir.judul,
        ringkasan: butir.ringkasan,
        kriteria: butir.kriteria.map((k) => ({
          kode: k.kode,
          judul: k.judul,
          deskripsi: k.deskripsi,
          statusEDS: butirAssessments[k.kode]?.status ?? 'belum',
          catatanKondisi: butirAssessments[k.kode]?.catatan ?? '',
        })),
      },
      kategoriDokumen: kategori,
      topikDiminta: topikDokumen.trim() || `${kategori} ${butir.judul}`,
      nomorSuratReferensi: nomorSuratAwal.trim(),
      tanggalDokumen: tanggalDokumen.trim(),
      konteksKhasMadrasah: konteksTambahan.trim() || 'Laksanakan sesuai standar madrasah unggulan berkarakter islami dan berbasis data.',
      kalkulatorButir44: butir44Section || undefined,
    };
  };

  const handleCopyPromptJson = async () => {
    try {
      const payload = buildPromptPayload();
      const promptStr = JSON.stringify(payload, null, 2);
      setGeneratedPromptJson(promptStr);
      await navigator.clipboard.writeText(promptStr);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2500);
      setPromptModalOpen(true);
    } catch {
      // Fallback if clipboard API blocked
    }
  };

  const handleImportExternalJson = () => {
    setImportJsonError(null);
    const raw = importedJsonInput.trim();
    if (!raw) {
      setImportJsonError('Tempelkan terlebih dahulu kode JSON atau teks dari AI eksternal.');
      return;
    }

    try {
      const parsed = tryParseExternalJson(raw);
      const isJsonValid = parsed !== null;

      let judul = sanitizePlainText(topikDokumen);
      let narasi = '';
      let bagian: GeneratedEvidencePackage['bagianDokumen'] = [];
      let nomor = sanitizePlainText(nomorSuratAwal);
      let tanggal = sanitizePlainText(tanggalDokumen);
      let pembuka = `Berdasarkan hasil evaluasi dan pemenuhan kriteria ${butir.kode} pada ${profile.namaMadrasah}, disusun dokumen ini sebagai bukti fisik pendukung akreditasi tahun 2026.`;
      let penutup = 'Demikian dokumen bukti fisik dan narasi isian ini disusun untuk dipergunakan sebagaimana mestinya dalam proses penilaian akreditasi madrasah.';
      let checklist = ['Salinan SK atau dokumen resmi', 'Dokumentasi foto kegiatan', 'Lembar rekapitulasi penunjang'];
      let jabatan = 'Kepala Madrasah';

      if (isJsonValid && parsed) {
        judul =
          sanitizePlainText(
            parsed.judulDokumen ?? parsed.judul ?? parsed.namaDokumen ?? topikDokumen
          ) || judul;

        narasi = sanitizePlainText(
          parsed.narasiSispena ?? parsed.narasi ?? parsed.deskripsiSispena ?? parsed.sispena ?? '',
          true
        );

        bagian = sanitizeSections(
          parsed.bagianDokumen ?? parsed.bagian ?? parsed.daftarBagian
        );

        nomor = sanitizePlainText(parsed.nomorSurat ?? parsed.nomor ?? nomorSuratAwal) || nomor;
        tanggal =
          sanitizePlainText(parsed.tanggalDokumen ?? parsed.tanggal ?? tanggalDokumen) || tanggal;
        pembuka = sanitizePlainText(parsed.pembukaDokumen ?? parsed.pembuka) || pembuka;
        penutup = sanitizePlainText(parsed.penutupDokumen ?? parsed.penutup) || penutup;

        const rawChecklist = parsed.daftarChecklistBukti ?? parsed.lampiran;
        if (Array.isArray(rawChecklist)) {
          const sanitizedList = rawChecklist
            .map((item) => sanitizePlainText(item).replace(/^[-•]\s+/, '').trim())
            .filter(Boolean);
          if (sanitizedList.length > 0) {
            checklist = sanitizedList;
          }
        }

        jabatan =
          sanitizePlainText(parsed.penandaTanganJabatan ?? parsed.jabatanPenandatangan) || jabatan;
      }

      if (!isJsonValid || bagian.length === 0) {
        const cleanedPlain = raw
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();

        const sispenaMatch = cleanedPlain.match(/(?:narasi\s*sispena|sispena)[:\s"]+([^"]+)/i);
        if (sispenaMatch && sispenaMatch[1]) {
          narasi = sanitizePlainText(sispenaMatch[1], true);
        } else if (!narasi) {
          narasi = `Dokumen ${kategori} untuk ${butir.kode} ${butir.judul} di ${profile.namaMadrasah} telah disusun sesuai kriteria BAN-PDM 2026.`;
        }

        const lines = cleanedPlain
          .split('\n')
          .map((l) => sanitizePlainText(l))
          .filter(Boolean);
        const sections: Array<{ judulBagian: string; isiParagraf: string[] }> = [];
        let currentTitle = 'KETENTUAN DAN PELAKSANAAN';
        let currentParas: string[] = [];

        for (const line of lines) {
          const isHeading = /^(?:bab|[A-Z]\.|\d+\.)/i.test(line) && line.length < 80;
          if (isHeading) {
            if (currentParas.length > 0) {
              sections.push({ judulBagian: currentTitle, isiParagraf: [...currentParas] });
              currentParas = [];
            }
            currentTitle = line.toUpperCase();
          } else {
            currentParas.push(line);
          }
        }
        if (currentParas.length > 0) {
          sections.push({ judulBagian: currentTitle, isiParagraf: [...currentParas] });
        }

        bagian =
          sections.length > 0
            ? sections
            : [
                {
                  judulBagian: sanitizePlainText(topikDokumen).toUpperCase() || 'BAGIAN DOKUMEN',
                  isiParagraf: [sanitizePlainText(cleanedPlain)],
                },
              ];
      }

      if (!narasi) {
        narasi = `Berdasarkan pemenuhan kriteria ${butir.kode} (${butir.judul}), ${profile.namaMadrasah} telah mengimplementasikan seluruh standar operasional dan program kerja secara konsisten.`;
      }

      const newDoc: GeneratedEvidencePackage = {
        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        butirId: butir.id,
        createdAt: new Date().toISOString(),
        kategoriDokumen: kategori,
        judulDokumen: judul || topikDokumen,
        nomorSurat: nomor,
        tanggalDokumen: tanggal,
        narasiSispena: narasi,
        pembukaDokumen: pembuka,
        bagianDokumen: bagian,
        penutupDokumen: penutup,
        daftarChecklistBukti: checklist,
        penandaTanganJabatan: jabatan,
      };

      onSaveGeneratedDoc(newDoc);
      onSelectDocId(newDoc.id);
      setImportedJsonInput('');
      setPromptModalOpen(false);
      onChangeTab('preview');
    } catch (err: unknown) {
      setImportJsonError(
        err instanceof Error
          ? err.message
          : 'Gagal memproses teks yang ditempelkan. Pastikan format teks atau JSON valid.'
      );
    }
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const butir44Metrics = butir.id === '4.4' ? calculateButir44Metrics(butir44Data) : null;

      const res = await fetch('/api/generate-evidence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          butir: {
            id: butir.id,
            kode: butir.kode,
            judul: butir.judul,
            ringkasan: butir.ringkasan,
            komponenJudul: `${komponen.kode}: ${komponen.judul}`,
            catatanKhusus: butir.catatanKhusus,
            kriteria: butir.kriteria.map((k) => ({
              kode: k.kode,
              judul: k.judul,
              deskripsi: k.deskripsi,
              status: butirAssessments[k.kode]?.status ?? 'belum',
              catatan: butirAssessments[k.kode]?.catatan ?? '',
            })),
          },
          kategoriDokumen: kategori,
          topikDokumen: topikDokumen.trim() || `${kategori} ${butir.judul}`,
          nomorSuratAwal: nomorSuratAwal.trim(),
          tanggalDokumen: tanggalDokumen.trim(),
          konteksTambahan: konteksTambahan.trim(),
          butir44Ringkasan: butir44Metrics
            ? {
                totalMuridPeriode: butir44Data.totalMuridPeriode,
                jumlahMuridUnikDenganBukti: butir44Data.jumlahMuridUnikDenganBukti,
                persentase: butir44Metrics.persentase,
                labelTingkat: butir44Metrics.labelTingkat,
                rincianKategori: butir44Data.rincianKategori,
              }
            : undefined,
        }),
      });

      const rawResponse = await res.text();
      let data: Partial<GeneratedEvidencePackage> & { error?: string } = {};
      if (rawResponse) {
        try {
          data = JSON.parse(rawResponse) as Partial<GeneratedEvidencePackage> & {
            error?: string;
          };
        } catch {
          throw new Error(
            res.ok
              ? 'Server mengembalikan format respons yang tidak valid (bukan JSON).'
              : `Server mengembalikan respons non-JSON (HTTP ${res.status}): ${rawResponse.slice(0, 140)}`
          );
        }
      }

      if (!res.ok) {
        throw new Error(
          data.error || `Terjadi kesalahan saat membuat dokumen (HTTP ${res.status}).`
        );
      }

      const newDoc: GeneratedEvidencePackage = {
        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        butirId: butir.id,
        createdAt: new Date().toISOString(),
        kategoriDokumen: kategori,
        judulDokumen: sanitizePlainText(data.judulDokumen) || sanitizePlainText(topikDokumen),
        nomorSurat: sanitizePlainText(data.nomorSurat) || sanitizePlainText(nomorSuratAwal),
        tanggalDokumen: sanitizePlainText(data.tanggalDokumen) || sanitizePlainText(tanggalDokumen),
        narasiSispena: sanitizePlainText(data.narasiSispena, true),
        pembukaDokumen: sanitizePlainText(data.pembukaDokumen),
        bagianDokumen: sanitizeSections(data.bagianDokumen),
        penutupDokumen: sanitizePlainText(data.penutupDokumen),
        daftarChecklistBukti: Array.isArray(data.daftarChecklistBukti)
          ? data.daftarChecklistBukti
              .map((item) => sanitizePlainText(item).replace(/^[-•]\s+/, '').trim())
              .filter(Boolean)
          : [],
        penandaTanganJabatan: sanitizePlainText(data.penandaTanganJabatan) || 'Kepala Madrasah',
      };

      onSaveGeneratedDoc(newDoc);
      onSelectDocId(newDoc.id);
      onChangeTab('preview');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghubungi server generator dokumen.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Butir */}
      <section className="no-print bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
              <span className="text-emerald-800 font-semibold">{komponen.kode}</span>
              <span aria-hidden="true">·</span>
              <span>{komponen.judul}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{butir.kriteria.length} Kriteria</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {butir.kode}: {butir.judul}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{butir.ringkasan}</p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
            <div className="text-left lg:text-right">
              <div className="text-xs text-slate-500">Proyeksi Capaian Mandiri</div>
              <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                {score.labelTingkat}{' '}
                <span className="text-sm font-mono font-normal text-slate-500">
                  ({score.persentase.toFixed(0)}%)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!prevButir}
                onClick={() => prevButir && onSelectButir(prevButir.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{prevButir ? prevButir.id : 'Awal'}</span>
              </button>
              <button
                type="button"
                disabled={!nextButir}
                onClick={() => nextButir && onSelectButir(nextButir.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
              >
                <span>{nextButir ? nextButir.id : 'Akhir'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Segmented Workspace Mode Switch */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => onChangeTab('eds')}
              className={`px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                activeTab === 'eds'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1. Penilaian Mandiri (EDS)
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('generator')}
              className={`px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                activeTab === 'generator'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2. Generator Bukti &amp; Sispena
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('preview')}
              className={`px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                activeTab === 'preview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              3. Pratinjau Cetak ({documentsForButir.length})
            </button>
          </div>

          {butir.id === '4.4' && (
            <button
              type="button"
              onClick={onOpenCalculator44}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Buka Kalkulator Rumus Butir 4.4</span>
            </button>
          )}
        </div>
      </section>

      {/* TAB 1: PENILAIAN MANDIRI (EDS) */}
      {activeTab === 'eds' && (
        <section className="no-print bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Checklist Kriteria Penilaian Mandiri ({butir.kriteria.length} Kriteria)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tandai keterpenuhan kondisi faktual di madrasah dan tambahkan catatan bukti nyata untuk memperkaya narasi Sispena.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onMarkAllTerpenuhi}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
              >
                Tandai Semua Terpenuhi
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('generator')}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap"
              >
                Lanjut Buat Bukti Fisik
              </button>
            </div>
          </div>

          {butir.catatanKhusus && (
            <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 leading-relaxed">
              <span className="font-bold">Catatan Instrumen: </span>
              {butir.catatanKhusus}
            </div>
          )}

          <div className="divide-y divide-slate-200">
            {butir.kriteria.map((k) => {
              const current: CriterionAssessment = butirAssessments[k.kode] ?? {
                status: 'belum',
                catatan: '',
              };

              const statuses: Array<{ value: CriterionStatus; label: string }> = [
                { value: 'belum', label: 'Belum' },
                { value: 'sebagian', label: 'Sebagian' },
                { value: 'terpenuhi', label: 'Terpenuhi' },
              ];

              return (
                <div key={k.kode} className="p-5 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-semibold text-emerald-800 tabular-nums shrink-0">
                          {k.kode}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{k.judul}</h3>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{k.deskripsi}</p>
                    </div>

                    <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md shrink-0 self-start">
                      {statuses.map((st) => {
                        const isSelected = current.status === st.value;
                        const activeStyle =
                          st.value === 'terpenuhi'
                            ? 'bg-emerald-700 text-white'
                            : st.value === 'sebagian'
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-800 text-white';

                        return (
                          <button
                            key={st.value}
                            type="button"
                            onClick={() =>
                              onUpdateCriterion(k.kode, { ...current, status: st.value })
                            }
                            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                              isSelected
                                ? activeStyle
                                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <input
                      type="text"
                      value={current.catatan}
                      onChange={(e) =>
                        onUpdateCriterion(k.kode, { ...current, catatan: e.target.value })
                      }
                      placeholder="Catatan bukti faktual di madrasah (opsional, otomatis masuk ke draf dokumen & Sispena)..."
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 focus:bg-white"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: GENERATOR BUKTI FISIK & SISPENA */}
      {activeTab === 'generator' && (
        <section className="no-print space-y-5">
          {/* Component-specific Evidence Focus Banner */}
          <div className="bg-emerald-950 text-white rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Menu Generator Khusus {komponen.kode} · {komponen.judul}
              </div>
              <p className="text-xs sm:text-sm text-emerald-50/95 leading-relaxed max-w-4xl">
                {komponen.fokusBuktiFisik}
              </p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <div className="text-[11px] text-emerald-300">Jenis Bukti {butir.kode}</div>
              <div className="font-mono text-sm font-bold text-white tabular-nums">
                {butir.kategoriTersedia.length} Jenis Utama
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <h2 className="text-sm font-bold text-slate-900">
                  Menu Bukti Fisik Prioritas ({butir.kode})
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-3">
                  Disesuaikan khusus dengan kebutuhan {komponen.kode} dan item kriteria {butir.kode}. Klik templat untuk mengisi otomatis.
                </p>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                  {butir.dokumenDisarankan.map((preset, idx) => {
                    const isSelected =
                      topikDokumen === preset.judul && kategori === preset.kategori;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          handleSelectKategori(preset.kategori);
                          setTopikDokumen(preset.judul);
                        }}
                        className={`w-full text-left p-3.5 transition-colors ${
                          isSelected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-emerald-800">
                            {preset.kategori}
                          </span>
                          {preset.kriteriaTerkait && preset.kriteriaTerkait.length > 0 && (
                            <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                              Item {preset.kriteriaTerkait.join(', ')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-slate-900 mt-0.5">{preset.judul}</div>
                        <div className="text-xs text-slate-500 mt-1 leading-snug">
                          {preset.deskripsiSingkat}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
              <h2 className="text-base font-bold text-slate-900">
                Konfigurasi Generator Dokumen &amp; Narasi Sispena
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">
                Menghasilkan naskah administrasi siap cetak berkop {profile.namaMadrasah} beserta narasi isian Sispena 2026.
              </p>

              {errorMsg && (
                <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-md flex items-start gap-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Gagal membuat dokumen: </span>
                    {errorMsg}
                  </div>
                </div>
              )}

              <form onSubmit={handleGenerate} className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Jenis Dokumen Administrasi ({butir.kode})
                    </label>
                    {komponen.jenisDokumenKomponen.length > butir.kategoriTersedia.length && (
                      <button
                        type="button"
                        onClick={() => setShowAllKomponenCats((v) => !v)}
                        className="text-[11px] font-medium text-emerald-800 hover:underline"
                      >
                        {showAllKomponenCats
                          ? `Tampilkan khusus ${butir.kode} (${butir.kategoriTersedia.length})`
                          : `Lihat semua jenis di ${komponen.kode} (${komponen.jenisDokumenKomponen.length})`}
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(showAllKomponenCats
                      ? komponen.jenisDokumenKomponen.map((c) => c.kategori)
                      : butir.kategoriTersedia
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleSelectKategori(cat)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          kategori === cat
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {(() => {
                    const roleInfo = komponen.jenisDokumenKomponen.find(
                      (c) => c.kategori === kategori
                    );
                    return roleInfo ? (
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">Peran di {komponen.kode}:</span>{' '}
                        {roleInfo.ringkasanPeran}
                      </p>
                    ) : null;
                  })()}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Judul / Topik Dokumen
                  </label>
                  <input
                    type="text"
                    required
                    value={topikDokumen}
                    onChange={(e) => setTopikDokumen(e.target.value)}
                    placeholder={`Contoh: ${butir.dokumenDisarankan[0]?.judul ?? butir.judul}`}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {komponen.id === 1
                        ? 'Kode Perangkat / Nomor Dokumen'
                        : 'Nomor Surat / Kode Dokumen'}
                    </label>
                    <input
                      type="text"
                      value={nomorSuratAwal}
                      onChange={(e) => setNomorSuratAwal(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Penetapan / Penyusunan
                    </label>
                    <input
                      type="text"
                      value={tanggalDokumen}
                      onChange={(e) => setTanggalDokumen(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Konteks Nyata &amp; Detail Khas Madrasah (Opsional)
                  </label>
                  <textarea
                    rows={4}
                    value={konteksTambahan}
                    onChange={(e) => setKonteksTambahan(e.target.value)}
                    placeholder={getKonteksPlaceholder(komponen.id)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleCopyPromptJson}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-md transition-colors whitespace-nowrap"
                  >
                    {copiedPrompt ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedPrompt ? 'Prompt JSON Tersalin!' : 'Salin Prompt JSON (ChatGPT / Claude)'}</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menyusun Dokumen &amp; Narasi...</span>
                      </>
                    ) : (
                      <>
                        <FilePlus2 className="w-4 h-4" />
                        <span>Hasilkan Dokumen &amp; Narasi Sispena</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {promptModalOpen && (
                <div className="mt-5 p-4 bg-emerald-50/90 border border-emerald-300 rounded-lg space-y-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                      <Sparkles className="w-4 h-4 text-emerald-700" />
                      <span>Salin Prompt &amp; Tempel Hasil AI Eksternal</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPromptModalOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800 font-medium"
                    >
                      Tutup
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      1. Salin Prompt JSON untuk dikirim ke ChatGPT, Claude, atau Gemini Chat:
                    </label>
                    <textarea
                      rows={4}
                      readOnly
                      value={generatedPromptJson}
                      className="w-full text-xs font-mono bg-white border border-slate-300 rounded p-2 text-slate-800 select-all"
                    />
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-emerald-200">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      2. Tempel (Paste) hasil JSON dari ChatGPT atau Claude di bawah ini:
                    </label>
                    {importJsonError && (
                      <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                        {importJsonError}
                      </div>
                    )}
                    <textarea
                      rows={6}
                      value={importedJsonInput}
                      onChange={(e) => setImportedJsonInput(e.target.value)}
                      placeholder='Tempelkan teks JSON lengkap di sini (misalnya {"judulDokumen": "...", "narasiSispena": "...", "bagianDokumen": [...]})...'
                      className="w-full text-xs font-mono bg-white border border-slate-300 rounded p-2 text-slate-800 focus:outline-none focus:border-emerald-700"
                    />
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleImportExternalJson}
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors"
                      >
                        Simpan &amp; Tampilkan Dokumen (Pratinjau)
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: PRATINJAU CETAK & SISPENA */}
      {activeTab === 'preview' && (
        <section className="space-y-4">
          {documentsForButir.length === 0 ? (
            <div className="no-print bg-white border border-slate-200 rounded-lg p-12 text-center">
              <Printer className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h2 className="text-sm font-bold text-slate-900">
                Belum Ada Dokumen Bukti Fisik untuk {butir.kode}
              </h2>
              <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
                Buat dokumen {butir.kategoriTersedia.join(', ')} yang dibutuhkan pada {butir.kode} sekaligus dengan narasi isian Sispena 2026.
              </p>
              <button
                type="button"
                onClick={() => onChangeTab('generator')}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Buat Dokumen Sekarang</span>
              </button>
            </div>
          ) : (
            <>
              {documentsForButir.length > 1 && (
                <div className="no-print bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600 px-1">
                    Dokumen Tersimpan ({documentsForButir.length}):
                  </span>
                  {documentsForButir.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectDocId(d.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors truncate max-w-xs ${
                        selectedDoc?.id === d.id
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-300 font-semibold'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {d.kategoriDokumen}: {d.judulDokumen}
                    </button>
                  ))}
                </div>
              )}

              {selectedDoc && (
                <DocumentPrintPreview
                  doc={selectedDoc}
                  profile={profile}
                  onUpdateDocument={onUpdateDocument}
                />
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

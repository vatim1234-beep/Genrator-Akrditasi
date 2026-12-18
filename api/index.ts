import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

export const maxDuration = 60;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada environment server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeJsonStringValue(value: unknown, preserveParagraphBreaks = false): string {
  if (typeof value !== 'string') {
    return '';
  }

  let cleaned = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/[\p{Extended_Pictographic}\uFE0E\uFE0F\u200D]/gu, '')
    .replace(/[*#_`~]/g, '')
    .replace(/\\"/g, '"');

  if (preserveParagraphBreaks) {
    cleaned = cleaned
      .replace(/\\r\\n|\\n|\\r/g, '\n')
      .replace(/\r\n|\r/g, '\n')
      .replace(/\\t|\t/g, ' ')
      .replace(/\\/g, '')
      .split('\n')
      .map((line) => line.replace(/[ ]{2,}/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else {
    cleaned = cleaned
      .replace(/\\r\\n|\\n|\\r|\\t/g, ' ')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\\/g, '')
      .replace(/[ ]{2,}/g, ' ')
      .trim();
  }

  return cleaned;
}

function parseStrictJsonResponse(rawText: string): Record<string, unknown> {
  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(stripped) as Record<string, unknown>;
  } catch {
    const firstBrace = stripped.indexOf('{');
    const lastBrace = stripped.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = stripped
        .slice(firstBrace, lastBrace + 1)
        .replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(candidate) as Record<string, unknown>;
    }
    throw new Error('Respons bukan objek JSON yang valid.');
  }
}

function sanitizeEvidenceResponse(
  raw: Record<string, unknown>,
  fallback: {
    judulDokumen: string;
    nomorSurat: string;
    tanggalDokumen: string;
  }
) {
  const rawBagian = Array.isArray(raw.bagianDokumen) ? raw.bagianDokumen : [];
  const bagianDokumen = rawBagian
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((bagian) => {
      const isiParagraf = Array.isArray(bagian.isiParagraf)
        ? bagian.isiParagraf
            .map((p) => sanitizeJsonStringValue(p))
            .filter(Boolean)
        : [];

      const poin = Array.isArray(bagian.poin)
        ? bagian.poin
            .map((pt) => sanitizeJsonStringValue(pt).replace(/^[-•]\s+/, '').trim())
            .filter(Boolean)
        : undefined;

      let tabel: { kolom: string[]; baris: string[][] } | undefined;
      if (bagian.tabel && typeof bagian.tabel === 'object') {
        const rawTabel = bagian.tabel as Record<string, unknown>;
        const kolom = Array.isArray(rawTabel.kolom)
          ? rawTabel.kolom.map((col) => sanitizeJsonStringValue(col)).filter(Boolean)
          : [];
        const baris = Array.isArray(rawTabel.baris)
          ? rawTabel.baris
              .filter((row): row is unknown[] => Array.isArray(row))
              .map((row) => row.map((cell) => sanitizeJsonStringValue(cell)))
          : [];
        if (kolom.length > 0) {
          tabel = { kolom, baris };
        }
      }

      return {
        judulBagian: sanitizeJsonStringValue(bagian.judulBagian) || 'Bagian Dokumen',
        isiParagraf,
        ...(poin && poin.length > 0 ? { poin } : {}),
        ...(tabel ? { tabel } : {}),
      };
    });

  const daftarChecklistBukti = Array.isArray(raw.daftarChecklistBukti)
    ? raw.daftarChecklistBukti
        .map((item) => sanitizeJsonStringValue(item).replace(/^[-•]\s+/, '').trim())
        .filter(Boolean)
    : [];

  return {
    judulDokumen: sanitizeJsonStringValue(raw.judulDokumen) || fallback.judulDokumen,
    nomorSurat: sanitizeJsonStringValue(raw.nomorSurat) || fallback.nomorSurat,
    tanggalDokumen: sanitizeJsonStringValue(raw.tanggalDokumen) || fallback.tanggalDokumen,
    narasiSispena: sanitizeJsonStringValue(raw.narasiSispena, true),
    pembukaDokumen: sanitizeJsonStringValue(raw.pembukaDokumen),
    bagianDokumen,
    penutupDokumen: sanitizeJsonStringValue(raw.penutupDokumen),
    daftarChecklistBukti,
    penandaTanganJabatan: sanitizeJsonStringValue(raw.penandaTanganJabatan) || 'Kepala Madrasah',
  };
}

interface GenerateEvidenceRequest {
  profile: {
    jenjang: string;
    status: string;
    namaMadrasah: string;
    namaYayasan: string;
    nsm: string;
    npsn: string;
    alamat: string;
    kabupatenKota: string;
    provinsi: string;
    kepalaMadrasah: string;
    nipKepala: string;
    ketuaTimAkreditasi: string;
    tahunPelajaran: string;
  };
  butir: {
    id: string;
    kode: string;
    judul: string;
    ringkasan: string;
    komponenJudul: string;
    kriteria: Array<{
      kode: string;
      judul: string;
      deskripsi: string;
      status?: string;
      catatan?: string;
    }>;
    catatanKhusus?: string;
  };
  kategoriDokumen: string;
  topikDokumen: string;
  nomorSuratAwal: string;
  tanggalDokumen: string;
  konteksTambahan: string;
  butir44Ringkasan?: {
    totalMuridPeriode: number;
    jumlahMuridUnikDenganBukti: number;
    persentase: number;
    labelTingkat: string;
    rincianKategori: Record<string, number>;
  };
}

function getCategoryGuidance(kategori: string): string {
  switch (kategori) {
    case 'SK':
      return 'Susun konsideran Menimbang, Mengingat (regulasi relevan seperti UU Sisdiknas, PMA Kurikulum Madrasah, Permendikbudristek/Keputusan BAN-PDM 2026), Memutuskan, Menetapkan (Diktum Kesatu s.d. Keempat) serta Lampiran tabel susunan tim/pembagian tugas yang konkret.';
    case 'Dokumen Kebijakan':
      return 'Susun Naskah Kebijakan Resmi Madrasah berisi Landasan dan Tujuan Kebijakan, Prinsip/Standar Operasional yang Ditetapkan, Peta Peran dan Tanggung Jawab Warga Madrasah (dalam tabel terstruktur), Mekanisme Sosialisasi, serta Evaluasi dan Peninjauan Berkala.';
    case 'Dokumen Kurikulum':
      return 'Susun Dokumen Perangkat Kurikulum Madrasah (KOM / Struktur Program / Format Rapor P5RA) berisi Rasional dan Kekhasan Madrasah, Keselarasan Standar Nasional (SKL/SI/Proses), Matriks Struktur Muatan / Integrasi Intra-Ko-Ekstrakurikuler / Rubrik Deskriptif dalam tabel, serta Mekanisme Evaluasi Kurikulum.';
    case 'SOP':
      return 'Susun Identitas SOP, Tujuan, Ruang Lingkup, Definisi/Prinsip, Prosedur Langkah demi Langkah (dalam bentuk tabel alur kerja berisi No, Tahapan Prosedur, Pelaksana, Mutu Baku/Kelengkapan, dan Output), serta Mekanisme Evaluasi.';
    case 'Program Kerja':
      return 'Susun Latar Belakang, Tujuan dan Sasaran, Indikator Keberhasilan, Matriks Jadwal dan Rencana Pelaksanaan Kegiatan (tabel berisi No, Nama Kegiatan, Sasaran, Waktu/Semester, Penanggung Jawab, Indikator Bukti Fisik), dan Pembiayaan/Evaluasi.';
    case 'Modul Ajar / RPP':
      return 'Susun Identitas Perangkat Ajar (Mata Pelajaran, Jenjang/Fase, Kelas, Alokasi Waktu), Capaian dan Tujuan Pembelajaran selaras hasil asesmen awal, Diferensiasi Strategi dan Perpaduan Media Digital-Nondigital, Langkah Pembelajaran (Pendahuluan, Inti Berbasis Penalaran/Konteks Nyata, Penutup dan Refleksi Murid) dalam tabel atau tahapan terstruktur, serta Rencana Asesmen Formatif-Sumatif.';
    case 'LKPD / Bahan Ajar':
      return 'Susun Identitas LKPD (Topik, Fase/Kelas, Tujuan Aktivitas), Petunjuk Belajar Murid, Pemantik Masalah Kontekstual Kehidupan Nyata, Panduan Eksplorasi Sumber dan Pengujian Gagasan Berbasis Data/Bukti (sertakan tabel pengamatan/analisis yang siap diisi murid), dan Pertanyaan Refleksi Pemahaman Murid.';
    case 'Jurnal Guru':
      return 'Susun Identitas Guru/Wali Kelas dan Semester, Tujuan Pencatatan, Tabel Log Jurnal Praktis siap cetak (berisi No, Tanggal/Pertemuan, Kelas/Inisial Murid, Situasi/Topik/Fokus Observasi, Respons/Strategi Pendampingan Guru, dan Tindak Lanjut/Refleksi), serta Ringkasan Evaluasi Berkala Guru.';
    case 'Instrumen & Rubrik':
      return 'Susun Identitas dan Tujuan Pengukuran Instrumen, Kisi-Kisi Aspek/Indikator yang Dinilai, Tabel Rubrik Skala Penilaian (misal Kurang/Cukup/Baik/Sangat Baik beserta deskriptor perilaku/karya yang terukur atau Ceklis Observasi), Pedoman Penskoran, dan Skema Tindak Lanjut Penguatan/Pengayaan.';
    case 'Dokumen Anggaran':
      return 'Susun Ringkasan Perencanaan/Pertanggungjawaban Keuangan Madrasah (RKAM/RAPBM/LPJ), Prioritas Alokasi Berbasis Data Kebutuhan Murid (Pembelajaran, Pelindungan Murid, Kompetensi PTK), Tabel Matriks Rincian Anggaran/Realisasi (No, Uraian Program/Pos, Sumber Dana BOS/Komite/Yayasan, Target Anggaran, Realisasi/Jadwal, Bukti Verifikasi), serta Mekanisme Pengendalian Perubahan dan Transparansi Publik.';
    case 'Inventaris & Sarpras':
      return 'Susun Identitas Pengelolaan Sarpras/K3 Madrasah, Ringkasan Pemetaan Kebutuhan dan Aksesibilitas Ramah Disabilitas, Tabel Matriks Inventaris/Titik Risiko/Jadwal Pemeliharaan (No, Nama Ruang/Sarana/Titik Rawan, Kondisi/Status Akses Disabilitas, Jadwal Perawatan/Mitigasi, Penanggung Jawab, Tindak Lanjut Perbaikan), serta Rekap Pelaporan Berkala.';
    case 'Naskah MoU':
      return 'Susun Komparisi Para Pihak (Kepala Madrasah sebagai Pihak Pertama dan Pimpinan Lembaga Mitra seperti Puskesmas/Psikolog/BPBD/DUDI/Komite sebagai Pihak Kedua), Maksud dan Tujuan Kerja Sama, Ruang Lingkup dan Batas Kewenangan Kolaborasi, Hak dan Kewajiban Para Pihak (termasuk aspek pelindungan anak), Jangka Waktu, Mekanisme Evaluasi Manfaat Kemitraan (dalam tabel indikator kerja sama), serta Penutup dua pihak.';
    case 'Jurnal & Catatan Layanan':
      return 'Susun Identitas Unit Layanan (TPPK atau BK), Prinsip Kerahasiaan Data dan Pelindungan Korban/Murid (gunakan kode inisial/anonim), Alur Penanganan Awal dan Rujukan Ahli (PPA/Psikolog/Puskesmas), serta Tabel Format Register/Log Layanan dan Pemantauan Pasca-Penanganan (No/Kode Kasus, Tanggal, Kategori Isu/Sinyal Perilaku, Langkah Dukungan Awal/Pemulihan, Rujukan/Kolaborasi Ortu, Status Pemantauan).';
    case 'Portofolio & Prestasi':
      return 'Susun Pengantar Kurasi Partisipasi dan Karya Nonakademik Murid (menegaskan setiap murid unik dihitung 1 kali tanpa wajib menang lomba), Ringkasan Sebaran Kriteria (a) sampai (f), Tabel Katalog Bukti Karya/Ajang/Kontribusi Sosial/Organisasi (No, Nama/Inisial Murid dan Kelas, Kriteria Terpenuhi, Nama Ajang/Karya/Peran Organisasi, Bentuk Bukti Fisik Sertifikat/Foto/Tautan Digital), serta Catatan Verifikasi.';
    case 'Laporan & Rekap Data':
    case 'Tabel Rekap':
      return 'Susun Pengantar Resmi, Ringkasan Analisis Data, Tabel Rekapitulasi Lengkap dengan angka/indikator realistis sesuai profil madrasah (dan jika Butir 4.4 wajib memakai angka persis dari Data Kalkulator Butir 4.4), Analisis Kesenjangan/Pemerataan, serta Rekomendasi Tindak Lanjut.';
    case 'Berita Acara':
      return 'Susun narasi pembuka resmi (hari, tanggal, tempat, pimpinan rapat, jumlah peserta unsur guru/tendik/komite/orang tua/murid), Pokok Bahasan dan Hasil Kesepakatan, Tabel Daftar Hadir/Rekap Kesepakatan, serta Kalimat Penutup resmi.';
    default:
      return 'Susun Identitas Perangkat/Jurnal, Tujuan/CP, Langkah Aktivitas/Catatan Pendampingan, Instrumen Asesmen/Rubrik dalam tabel yang dapat langsung diisi, serta Bagian Refleksi.';
  }
}

const app = express();

// Pulihkan req.url apabila Vercel meneruskan rewrite /api/(.*) ke /api/index.ts?__path=$1
app.use((req: Request, _res: Response, next: NextFunction) => {
  const rawUrl = req.url || '/';
  const qIndex = rawUrl.indexOf('?');
  if (qIndex !== -1) {
    const params = new URLSearchParams(rawUrl.slice(qIndex + 1));
    const forwardedPath = params.get('__path');
    if (forwardedPath !== null) {
      params.delete('__path');
      const remainingQuery = params.toString();
      const cleanPath = forwardedPath.replace(/^\/+/, '');
      req.url = `/api/${cleanPath}${remainingQuery ? `?${remainingQuery}` : ''}`;
    }
  }
  next();
});

app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/generate-evidence', async (req: Request, res: Response) => {
  try {
    const payload = req.body as GenerateEvidenceRequest;
    if (!payload?.profile?.namaMadrasah || !payload?.butir?.id || !payload?.kategoriDokumen) {
      res.status(400).json({
        error: 'Data profil madrasah, butir instrumen, dan kategori dokumen wajib diisi.',
      });
      return;
    }

    const ai = getGeminiClient();

    const kriteriaListText = payload.butir.kriteria
      .map(
        (k) =>
          `- [${k.kode}] ${k.judul}: ${k.deskripsi}` +
          (k.status ? ` (Status EDS: ${k.status.toUpperCase()})` : '') +
          (k.catatan ? ` | Catatan Kondisi Madrasah: ${k.catatan}` : '')
      )
      .join('\n');

    const butir44Section =
      payload.butir.id === '4.4' && payload.butir44Ringkasan
        ? `\nDATA KALKULATOR RESMI BUTIR 4.4:\n- Total Murid Sasaran pada Periode Sama: ${payload.butir44Ringkasan.totalMuridPeriode} murid\n- Jumlah Murid Unik dengan Minimal 1 Bukti (Kriteria a-f): ${payload.butir44Ringkasan.jumlahMuridUnikDenganBukti} murid\n- Persentase Capaian: ${payload.butir44Ringkasan.persentase.toFixed(2)}% -> ${payload.butir44Ringkasan.labelTingkat}\n- Rincian per Kategori (murid dapat tercatat di >1 kategori, namun dihitung 1 kali pada total unik): a=${payload.butir44Ringkasan.rincianKategori.a_partisipasiAjang}, b=${payload.butir44Ringkasan.rincianKategori.b_keterampilanNonakademik}, c=${payload.butir44Ringkasan.rincianKategori.c_karyaInisiatif}, d=${payload.butir44Ringkasan.rincianKategori.d_kontribusiSosial}, e=${payload.butir44Ringkasan.rincianKategori.e_tanggungJawabOrganisasi}, f=${payload.butir44Ringkasan.rincianKategori.f_penghargaan}.\n`
        : '';

    const systemInstruction = `Anda adalah Asisten Ahli Akreditasi Satuan Pendidikan (BAN-PDM) Tahun 2026 khusus jenjang MTs dan MA di bawah Kementerian Agama RI.

TUGAS UTAMA:
1. Menyusun "narasiSispena": Narasi isian deskriptif Sispena 2026 yang siap tempel, objektif, kaya bukti nyata khas madrasah (${payload.profile.jenjang}), merujuk secara eksplisit seluruh kriteria butir yang ada tanpa klaim kosong, serta menyebutkan dokumen bukti fisik yang relevan dalam 3 sampai 4 paragraf padat dan terstruktur.
2. Menyusun Dokumen Administrasi dan Bukti Fisik Siap Cetak bertipe "${payload.kategoriDokumen}" yang autentik sesuai tata naskah dinas Kementerian Agama dan kebutuhan ${payload.butir.komponenJudul}. Panduan struktur khusus untuk "${payload.kategoriDokumen}": ${getCategoryGuidance(payload.kategoriDokumen)}
3. Mengisi seluruh data secara realistis, konsisten dengan nama madrasah dan kondisi yang diberikan sehingga langsung siap dicetak tanpa placeholder kosong seperti "[isi sendiri]".

ATURAN KETAT PEMBUATAN JSON (WAJIB DIPATUHI):
1. Murni JSON (Raw JSON Only): Keluarkan HANYA struktur JSON yang valid sesuai skema. Dilarang keras menyertakan teks pembuka, teks penutup, penjelasan tambahan, atau pembungkus blok kode Markdown seperti \`\`\`json dan \`\`\`.
2. Pembersihan Karakter (Sanitasi): Hilangkan seluruh karakter pengganggu, simbol acak, tanda bintang (*), tanda pagar (#), garis bawah (_), backtick (\`), emoji, tag HTML, atau escape character yang tidak perlu seperti \\t maupun \\n di dalam nilai string (kecuali pemisah antarparagraf pada narasiSispena yang rapi). Jangan gunakan format penebalan atau miring ala Markdown.
3. Bahasa Baku dan Rapi (EYD V / PUEBI): Seluruh teks di dalam nilai JSON wajib menggunakan bahasa Indonesia yang formal, baku, ejaan yang tepat, serta penggunaan huruf kapital dan tanda baca (titik, koma, titik dua) yang sesuai kaidah tata naskah dinas resmi.
4. Validitas Struktur: Pastikan semua nama key dan nilai string diapit tanda kutip ganda ("), tidak ada trailing comma pada akhir objek atau array, serta seluruh struktur tabel memiliki jumlah kolom yang konsisten pada setiap baris agar langsung siap di-parse oleh JSON.parse() tanpa galat.`;

    const prompt = `PROFIL MADRASAH:
- Nama Madrasah: ${payload.profile.namaMadrasah} (${payload.profile.jenjang} ${payload.profile.status})
- Yayasan/Penyelenggara: ${payload.profile.namaYayasan || 'Kementerian Agama RI'}
- NSM / NPSN: ${payload.profile.nsm} / ${payload.profile.npsn}
- Alamat: ${payload.profile.alamat}, ${payload.profile.kabupatenKota}, ${payload.profile.provinsi}
- Kepala Madrasah: ${payload.profile.kepalaMadrasah} (NIP: ${payload.profile.nipKepala || '-'})
- Ketua Tim Akreditasi: ${payload.profile.ketuaTimAkreditasi}
- Tahun Pelajaran: ${payload.profile.tahunPelajaran}

INSTRUMEN AKREDITASI BAN-PDM 2026:
- Komponen: ${payload.butir.komponenJudul}
- Butir: ${payload.butir.kode} — ${payload.butir.judul}
- Ringkasan Butir: ${payload.butir.ringkasan}
${payload.butir.catatanKhusus ? `- Catatan Khusus: ${payload.butir.catatanKhusus}` : ''}

DAFTAR KRITERIA YANG HARUS TERCERMIN:
${kriteriaListText}
${butir44Section}
PERMINTAAN DOKUMEN:
- Kategori Dokumen: ${payload.kategoriDokumen}
- Judul/Topik Diminta: ${payload.topikDokumen}
- Nomor Surat Awal Referensi: ${payload.nomorSuratAwal || '015/MTs.01/PP.00/07/2026'}
- Tanggal Dokumen: ${payload.tanggalDokumen || '14 Juli 2026'}
- Konteks Khas Madrasah dari Operator: ${payload.konteksTambahan || 'Laksanakan sesuai standar madrasah unggulan berkarakter islami, ramah anak, dan berbasis data.'}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            judulDokumen: {
              type: Type.STRING,
              description:
                'Judul resmi dokumen administrasi dalam bahasa Indonesia baku dan huruf kapital/judul resmi tanpa simbol Markdown.',
            },
            nomorSurat: {
              type: Type.STRING,
              description: 'Nomor surat atau kode dokumen resmi madrasah tanpa karakter acak.',
            },
            tanggalDokumen: {
              type: Type.STRING,
              description: 'Tanggal penetapan atau pelaksanaan dokumen sesuai ejaan resmi (misal: 14 Juli 2026).',
            },
            narasiSispena: {
              type: Type.STRING,
              description:
                'Narasi isian kolom deskripsi Sispena 2026 sepanjang 3 sampai 4 paragraf berbahasa Indonesia baku sesuai EYD/PUEBI, merujuk seluruh kriteria butir dan bukti fisik, tanpa simbol bintang, pagar, garis bawah, atau emoji.',
            },
            pembukaDokumen: {
              type: Type.STRING,
              description:
                'Paragraf pembuka dokumen resmi dalam satu teks utuh berbahasa baku tanpa tab atau simbol Markdown.',
            },
            bagianDokumen: {
              type: Type.ARRAY,
              description: 'Susunan bab, pasal, diktum, atau bagian inti dokumen yang terstruktur rapi.',
              items: {
                type: Type.OBJECT,
                properties: {
                  judulBagian: {
                    type: Type.STRING,
                    description: 'Judul subbagian dokumen yang rapi tanpa tanda pagar atau bintang.',
                  },
                  isiParagraf: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Daftar paragraf penjelasan baku dalam bagian ini, masing-masing sebagai string bersih satu paragraf.',
                  },
                  poin: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Daftar poin ketentuan/konsideran baku jika diperlukan, tanpa awalan simbol Markdown.',
                  },
                  tabel: {
                    type: Type.OBJECT,
                    description: 'Tabel terstruktur jika bagian ini membutuhkan matriks, jadwal, susunan tim, atau rekap.',
                    properties: {
                      kolom: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      baris: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.ARRAY,
                          items: { type: Type.STRING },
                        },
                      },
                    },
                    required: ['kolom', 'baris'],
                  },
                },
                required: ['judulBagian'],
              },
            },
            penutupDokumen: {
              type: Type.STRING,
              description: 'Kalimat penutup resmi dokumen sebelum blok tanda tangan sesuai kaidah EYD/PUEBI.',
            },
            daftarChecklistBukti: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                'Daftar 4 sampai 6 bukti pendukung tambahan (foto, daftar hadir, notulen, tangkapan layar) dalam bahasa baku.',
            },
            penandaTanganJabatan: {
              type: Type.STRING,
              description: 'Jabatan penanda tangan utama (misal: Kepala Madrasah).',
            },
          },
          required: [
            'judulDokumen',
            'nomorSurat',
            'tanggalDokumen',
            'narasiSispena',
            'pembukaDokumen',
            'bagianDokumen',
            'penutupDokumen',
            'daftarChecklistBukti',
            'penandaTanganJabatan',
          ],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({
        error: 'Layanan AI mengembalikan respons kosong. Silakan coba beberapa saat lagi.',
      });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = parseStrictJsonResponse(rawText);
    } catch {
      res.status(502).json({
        error: 'Format respons AI tidak valid (bukan JSON). Silakan ulangi pembuatan dokumen.',
      });
      return;
    }

    const sanitized = sanitizeEvidenceResponse(parsed, {
      judulDokumen: sanitizeJsonStringValue(payload.topikDokumen) || `${payload.kategoriDokumen} ${payload.butir.judul}`,
      nomorSurat: sanitizeJsonStringValue(payload.nomorSuratAwal) || '015/MTs.01/PP.00/07/2026',
      tanggalDokumen: sanitizeJsonStringValue(payload.tanggalDokumen) || '14 Juli 2026',
    });

    res.json({
      ...sanitized,
      butirId: payload.butir.id,
      kategoriDokumen: payload.kategoriDokumen,
    });
  } catch (err: unknown) {
    console.error('Error generating evidence:', err);
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi layanan Gemini API.';
    res.status(500).json({
      error: `Gagal menghasilkan dokumen bukti fisik: ${message}`,
    });
  }
});

// Fallback JSON 404 khusus endpoint /api/* agar tidak pernah mengembalikan HTML
app.use('/api', (req: Request, res: Response) => {
  res.status(404).json({
    error: `Endpoint API tidak ditemukan: ${req.method} ${req.originalUrl || req.url}`,
  });
});

// Penanganan error terpusat khusus /api/* agar selalu mengembalikan JSON valid
app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('API middleware error:', err);
  const status =
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof (err as { status: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 500;
  const message =
    err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server API.';
  res.status(status).json({ error: message });
});

export default app;

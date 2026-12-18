import { FileSpreadsheet } from 'lucide-react';
import { calculateButir44Metrics } from '../data/instrument2026';
import { Butir44Data } from '../types/accreditation';

interface Butir44CalculatorViewProps {
  data: Butir44Data;
  onChange: (updated: Butir44Data) => void;
  onGenerateReport: () => void;
}

export function Butir44CalculatorView({
  data,
  onChange,
  onGenerateReport,
}: Butir44CalculatorViewProps) {
  const metrics = calculateButir44Metrics(data);

  const handleTotalChange = (val: number) => {
    const safeTotal = Math.max(0, val);
    const safeUnique = Math.min(data.jumlahMuridUnikDenganBukti, safeTotal);
    onChange({
      ...data,
      totalMuridPeriode: safeTotal,
      jumlahMuridUnikDenganBukti: safeUnique,
    });
  };

  const handleUniqueChange = (val: number) => {
    const safeUnique = Math.min(Math.max(0, val), Math.max(0, data.totalMuridPeriode));
    onChange({
      ...data,
      jumlahMuridUnikDenganBukti: safeUnique,
    });
  };

  const updateKategori = (key: keyof Butir44Data['rincianKategori'], val: number) => {
    onChange({
      ...data,
      rincianKategori: {
        ...data.rincianKategori,
        [key]: Math.max(0, val),
      },
    });
  };

  const categories: Array<{
    key: keyof Butir44Data['rincianKategori'];
    code: string;
    label: string;
    contoh: string;
  }> = [
    {
      key: 'a_partisipasiAjang',
      code: 'a',
      label: 'Partisipasi kegiatan/ajang dalam atau luar sekolah',
      contoh: 'KSM, OSN, MTQ, O2SN, FLS2N, lomba classmeeting, festival literasi',
    },
    {
      key: 'b_keterampilanNonakademik',
      code: 'b',
      label: 'Keterampilan nonakademik',
      contoh: 'Tahfidz juz tertentu, tilawah, kaligrafi, pramuka, PBB, bela diri, desain',
    },
    {
      key: 'c_karyaInisiatif',
      code: 'c',
      label: 'Karya/inisiatif yang ditampilkan langsung/digital',
      contoh: 'Mading, buletin madrasah, pameran karya P5RA, video edukasi, podcast',
    },
    {
      key: 'd_kontribusiSosial',
      code: 'd',
      label: 'Kontribusi sosial bagi orang lain/lingkungan',
      contoh: 'Bakti sosial, bank sampah, Jumat bersih, penggalangan donasi bencana',
    },
    {
      key: 'e_tanggungJawabOrganisasi',
      code: 'e',
      label: 'Tanggung jawab dalam kelompok/organisasi/kepanitiaan',
      contoh: 'Pengurus OSIM, MPK, Dewan Galang/Ambalan, PMR, Rohis, panitia PHBI',
    },
    {
      key: 'f_penghargaan',
      code: 'f',
      label: 'Penghargaan yang diperoleh',
      contoh: 'Piagam juara, sertifikat apresiasi, medali, surat penghargaan madrasah',
    },
  ];

  const thresholds = [
    { level: 1, range: '< 25%', desc: 'Partisipasi murid dengan bukti nonakademik masih di bawah 25%.' },
    { level: 2, range: '25% – 50%', desc: 'Sebagian murid (25% hingga 50%) memiliki minimal 1 bukti partisipasi.' },
    { level: 3, range: '> 50% – 75%', desc: 'Mayoritas murid (>50% hingga 75%) terlibat aktif dengan bukti terdokumentasi.' },
    { level: 4, range: '> 75%', desc: 'Lebih dari 75% murid memiliki bukti partisipasi dan capaian nonakademik.' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-emerald-800">
              Komponen 4 · Butir 4.4 · Aturan Khusus Penskoran 2026
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Kalkulator Partisipasi &amp; Capaian Nonakademik Murid
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-3xl">
              Rumus resmi: (Jumlah murid sasaran dengan minimal 1 bukti pada kriteria a–f ÷ Total seluruh murid pada periode sama) × 100%. Setiap murid dihitung 1 kali; kemenangan lomba tidak diwajibkan.
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateReport}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Buat Tabel Rekap &amp; Narasi 4.4</span>
          </button>
        </div>
      </div>

      {/* Live Result Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Persentase Capaian Rumus</div>
          <div className="text-3xl font-bold font-mono text-slate-900 tabular-nums mt-1">
            {metrics.persentase.toFixed(2)}%
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            ({metrics.validCount} ÷ {data.totalMuridPeriode}) × 100%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Proyeksi Skor Butir 4.4</div>
          <div
            className={`text-2xl font-bold mt-1 ${
              metrics.tingkat === 4
                ? 'text-emerald-700'
                : metrics.tingkat >= 2
                ? 'text-amber-700'
                : 'text-red-700'
            }`}
          >
            {metrics.labelTingkat}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Berdasarkan ambang batas resmi BAN-PDM 2026
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Progres Menuju Tingkat 4 (&gt;75%)</span>
            <span className="font-mono tabular-nums">{metrics.persentase.toFixed(1)}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-sm overflow-hidden my-2">
            <div
              className={`h-full transition-all duration-200 ${
                metrics.tingkat === 4
                  ? 'bg-emerald-700'
                  : metrics.tingkat >= 2
                  ? 'bg-amber-600'
                  : 'bg-red-600'
              }`}
              style={{ width: `${Math.min(100, metrics.persentase)}%` }}
            />
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Target minimal Tingkat 4: {Math.floor(data.totalMuridPeriode * 0.75) + 1} murid unik
          </div>
        </div>
      </div>

      {/* Main Input Form + Threshold Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900">Data Populasi &amp; Murid Unik</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kelompok Kelas Sasaran
              </label>
              <input
                type="text"
                value={data.namaKelompokTarget}
                onChange={(e) => onChange({ ...data, namaKelompokTarget: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Periode Data
              </label>
              <input
                type="text"
                value={data.periodeData}
                onChange={(e) => onChange({ ...data, periodeData: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Total Seluruh Murid pada Periode Sama
              </label>
              <input
                type="number"
                min={0}
                value={data.totalMuridPeriode}
                onChange={(e) => handleTotalChange(Number(e.target.value))}
                className="w-full px-3 py-2 text-base font-mono font-semibold tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
              />
              <p className="text-xs text-slate-500 mt-1">Penyebut dalam rumus Butir 4.4.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Murid Unik dengan Minimal 1 Bukti (a–f)
              </label>
              <input
                type="number"
                min={0}
                max={data.totalMuridPeriode}
                value={data.jumlahMuridUnikDenganBukti}
                onChange={(e) => handleUniqueChange(Number(e.target.value))}
                className="w-full px-3 py-2 text-base font-mono font-semibold tabular-nums border border-emerald-600 rounded-md focus:outline-none focus:border-emerald-700"
              />
              <p className="text-xs text-slate-500 mt-1">
                Pembilang (tiap murid dihitung 1 kali, maks {data.totalMuridPeriode}).
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Rincian Jumlah Bukti per Kriteria (a–f)
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Angka di bawah boleh lebih besar jika dijumlahkan karena satu murid dapat aktif di lebih dari satu kriteria.
            </p>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
              {categories.map((cat) => (
                <div key={cat.key} className="p-3 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900">
                      ({cat.code}) {cat.label}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{cat.contoh}</div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={data.rincianKategori[cat.key]}
                    onChange={(e) => updateKategori(cat.key, Number(e.target.value))}
                    className="w-24 px-2.5 py-1.5 text-sm font-mono text-right tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700 shrink-0"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Tabel Ambang Tingkat Capaian Butir 4.4
            </h2>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md overflow-hidden">
              {thresholds.map((t) => {
                const isCurrent = metrics.tingkat === t.level;
                return (
                  <div
                    key={t.level}
                    className={`p-3.5 transition-colors ${
                      isCurrent ? 'bg-emerald-50' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-sm font-bold ${
                          isCurrent ? 'text-emerald-800' : 'text-slate-900'
                        }`}
                      >
                        Tingkat {t.level} {isCurrent ? '— Capaian Saat Ini' : ''}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
                        {t.range}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{t.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <label className="block text-sm font-bold text-slate-900 mb-2">
              Catatan Verifikasi Anti-Hitung Ganda
            </label>
            <textarea
              rows={4}
              value={data.catatanVerifikasi}
              onChange={(e) => onChange({ ...data, catatanVerifikasi: e.target.value })}
              className="w-full px-3 py-2 text-xs text-slate-700 border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700 leading-relaxed"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

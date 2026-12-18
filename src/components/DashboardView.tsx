import { ArrowRight, Calculator, FileText } from 'lucide-react';
import { useState } from 'react';
import { INSTRUMENT_BUTIR, INSTRUMENT_KOMPONEN } from '../data/instrument2026';
import {
  Butir44Data,
  CriterionAssessment,
  GeneratedEvidencePackage,
  MadrasahProfile,
} from '../types/accreditation';
import { computeButirScore, computeKomponenSummary } from '../utils/scoring';

interface DashboardViewProps {
  profile: MadrasahProfile;
  assessments: Record<string, Record<string, CriterionAssessment>>;
  butir44Data: Butir44Data;
  documents: GeneratedEvidencePackage[];
  onSelectButir: (butirId: string, initialTab?: 'eds' | 'generator' | 'preview') => void;
  onOpenCalculator44: () => void;
  onOpenProfile: () => void;
}

export function DashboardView({
  profile,
  assessments,
  butir44Data,
  documents,
  onSelectButir,
  onOpenCalculator44,
  onOpenProfile,
}: DashboardViewProps) {
  const [selectedKomponen, setSelectedKomponen] = useState<number>(0);

  const filteredButir =
    selectedKomponen === 0
      ? INSTRUMENT_BUTIR
      : INSTRUMENT_BUTIR.filter((b) => b.komponenId === selectedKomponen);

  const totalKriteria = INSTRUMENT_BUTIR.reduce((acc, b) => acc + b.kriteria.length, 0);
  const totalTerpenuhi = INSTRUMENT_BUTIR.reduce((acc, b) => {
    const s = computeButirScore(b, assessments[b.id], butir44Data);
    return acc + s.terpenuhiCount;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Madrasah Identity Hero Strip */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
              <span>Instrumen Akreditasi BAN-PDM 2026</span>
              <span aria-hidden="true">·</span>
              <span>Jenjang {profile.jenjang} ({profile.status})</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">NSM {profile.nsm}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">NPSN {profile.npsn}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              {profile.namaMadrasah}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Kepala Madrasah: <span className="font-medium text-slate-900">{profile.kepalaMadrasah}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">|</span>
              Ketua Tim Akreditasi: <span className="font-medium text-slate-900">{profile.ketuaTimAkreditasi}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">|</span>
              Tahun Pelajaran <span className="font-mono tabular-nums">{profile.tahunPelajaran}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenProfile}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Ubah Profil &amp; Kop Surat
            </button>
            <button
              type="button"
              onClick={onOpenCalculator44}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Calculator className="w-4 h-4" />
              <span>Kalkulator Butir 4.4</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column Komponen KPI Summary Strip */}
      <section aria-label="Ringkasan 4 Komponen Akreditasi" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {INSTRUMENT_KOMPONEN.map((komp) => {
          const sum = computeKomponenSummary(komp.id, assessments, butir44Data, documents);
          return (
            <div
              key={komp.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="text-xs font-semibold text-emerald-800">{komp.kode}</div>
                <h2 className="text-sm font-bold text-slate-900 mt-1 leading-snug">{komp.judul}</h2>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-slate-500">Butir</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {sum.jumlahButir}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Kriteria</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {sum.totalTerpenuhi}/{sum.totalKriteria}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Dokumen</div>
                  <div className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                    {sum.docCount}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Full 23-Butir Matrix Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Matriks Kesiapan 23 Butir Akreditasi BAN-PDM 2026
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Total {totalTerpenuhi} dari {totalKriteria} kriteria terpenuhi penuh · {documents.length} bukti fisik dihasilkan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setSelectedKomponen(0)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                selectedKomponen === 0
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua (23)
            </button>
            {INSTRUMENT_KOMPONEN.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setSelectedKomponen(k.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  selectedKomponen === k.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {k.kode}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-24">Butir</th>
                <th className="py-3 px-4">Fokus &amp; Kriteria Instrumen</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Keterpenuhan</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Proyeksi</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Bukti Fisik</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredButir.map((butir) => {
                const score = computeButirScore(butir, assessments[butir.id], butir44Data);
                const docCount = documents.filter((d) => d.butirId === butir.id).length;

                const statusColor =
                  score.tingkat === 4
                    ? 'text-emerald-700 font-semibold'
                    : score.tingkat >= 2
                    ? 'text-amber-700 font-semibold'
                    : 'text-red-700 font-semibold';

                return (
                  <tr key={butir.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums align-top">
                      {butir.kode}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="font-semibold text-slate-900 text-sm">{butir.judul}</div>
                      <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {butir.ringkasan}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap align-top">
                      {butir.id === '4.4'
                        ? `${score.persentase.toFixed(1)}%`
                        : `${score.terpenuhiCount}/${score.totalKriteria} kriteria`}
                    </td>
                    <td className={`py-3 px-4 text-right text-xs tabular-nums whitespace-nowrap align-top ${statusColor}`}>
                      {score.labelTingkat}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap align-top">
                      {docCount > 0 ? `${docCount} dokumen` : 'Belum ada'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectButir(butir.id, 'generator')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded transition-colors whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Buat Bukti</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectButir(butir.id, 'eds')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors whitespace-nowrap"
                        >
                          <span>Nilai</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

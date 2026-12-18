import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { INSTRUMENT_BUTIR, INSTRUMENT_KOMPONEN } from '../data/instrument2026';
import {
  Butir44Data,
  CriterionAssessment,
  GeneratedEvidencePackage,
} from '../types/accreditation';
import { computeButirScore } from '../utils/scoring';

interface ButirSidebarProps {
  activeButirId: string;
  isButirViewActive: boolean;
  assessments: Record<string, Record<string, CriterionAssessment>>;
  butir44Data: Butir44Data;
  documents: GeneratedEvidencePackage[];
  onSelectButir: (butirId: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function ButirSidebar({
  activeButirId,
  isButirViewActive,
  assessments,
  butir44Data,
  documents,
  onSelectButir,
  mobileOpen,
  onCloseMobile,
}: ButirSidebarProps) {
  const [query, setQuery] = useState('');

  const filteredButir = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INSTRUMENT_BUTIR;
    return INSTRUMENT_BUTIR.filter(
      (b) =>
        b.id.toLowerCase().includes(q) ||
        b.judul.toLowerCase().includes(q) ||
        b.kriteria.some((k) => k.judul.toLowerCase().includes(q))
    );
  }, [query]);

  const totalKriteriaAll = INSTRUMENT_BUTIR.reduce((acc, b) => acc + b.kriteria.length, 0);
  const totalTerpenuhiAll = INSTRUMENT_BUTIR.reduce((acc, b) => {
    const s = computeButirScore(b, assessments[b.id], butir44Data);
    return acc + s.terpenuhiCount;
  }, 0);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Instrumen BAN-PDM 2026</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
              {totalTerpenuhiAll} / {totalKriteriaAll} Kriteria Terpenuhi
            </p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
            aria-label="Tutup panel samping"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari butir atau kriteria..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 focus:bg-white"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {INSTRUMENT_KOMPONEN.map((komp) => {
          const items = filteredButir.filter((b) => b.komponenId === komp.id);
          if (items.length === 0) return null;

          return (
            <div key={komp.id}>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-slate-500 border-b border-slate-100 mb-1.5">
                {komp.kode}: {komp.judul}
              </div>
              <div className="space-y-0.5">
                {items.map((butir) => {
                  const score = computeButirScore(butir, assessments[butir.id], butir44Data);
                  const docCount = documents.filter((d) => d.butirId === butir.id).length;
                  const isActive = isButirViewActive && activeButirId === butir.id;

                  return (
                    <button
                      key={butir.id}
                      type="button"
                      onClick={() => {
                        onSelectButir(butir.id);
                        onCloseMobile();
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-start justify-between gap-2 ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-900 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono text-xs font-semibold tabular-nums shrink-0 text-emerald-800">
                            {butir.id}
                          </span>
                          <span className="text-xs leading-snug truncate">{butir.judul}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 font-normal tabular-nums flex items-center gap-1.5">
                          <span>
                            {butir.id === '4.4'
                              ? `${score.persentase.toFixed(0)}%`
                              : `${score.terpenuhiCount}/${score.totalKriteria}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>T{score.tingkat}</span>
                          {docCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-700 font-medium">{docCount} dok</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden lg:block w-72 shrink-0 h-[calc(100vh-3.5rem)] sticky top-14">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-50">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

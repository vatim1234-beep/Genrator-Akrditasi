import {
  Butir44Data,
  CriterionAssessment,
  GeneratedEvidencePackage,
  InstrumentButir,
} from '../types/accreditation';
import { calculateButir44Metrics, INSTRUMENT_BUTIR } from '../data/instrument2026';

export interface ButirScoreSummary {
  butirId: string;
  totalKriteria: number;
  terpenuhiCount: number;
  sebagianCount: number;
  belumCount: number;
  persentase: number;
  tingkat: 1 | 2 | 3 | 4;
  labelTingkat: string;
  sudahDinilai: boolean;
}

export function computeButirScore(
  butir: InstrumentButir,
  butirAssessments: Record<string, CriterionAssessment> | undefined,
  butir44Data: Butir44Data
): ButirScoreSummary {
  const totalKriteria = butir.kriteria.length;
  let terpenuhiCount = 0;
  let sebagianCount = 0;
  let belumCount = 0;

  for (const k of butir.kriteria) {
    const status = butirAssessments?.[k.kode]?.status ?? 'belum';
    if (status === 'terpenuhi') terpenuhiCount += 1;
    else if (status === 'sebagian') sebagianCount += 1;
    else belumCount += 1;
  }

  const sudahDinilai = terpenuhiCount > 0 || sebagianCount > 0 || Object.keys(butirAssessments ?? {}).length > 0;

  if (butir.id === '4.4') {
    const m = calculateButir44Metrics(butir44Data);
    return {
      butirId: butir.id,
      totalKriteria,
      terpenuhiCount,
      sebagianCount,
      belumCount,
      persentase: m.persentase,
      tingkat: m.tingkat,
      labelTingkat: m.labelTingkat,
      sudahDinilai: true,
    };
  }

  const poin = terpenuhiCount * 1 + sebagianCount * 0.5;
  const persentase = totalKriteria > 0 ? (poin / totalKriteria) * 100 : 0;

  let tingkat: 1 | 2 | 3 | 4 = 1;
  if (persentase > 75) tingkat = 4;
  else if (persentase > 50) tingkat = 3;
  else if (persentase >= 25) tingkat = 2;

  return {
    butirId: butir.id,
    totalKriteria,
    terpenuhiCount,
    sebagianCount,
    belumCount,
    persentase,
    tingkat,
    labelTingkat: `Tingkat ${tingkat}`,
    sudahDinilai,
  };
}

export function computeKomponenSummary(
  komponenId: number,
  assessments: Record<string, Record<string, CriterionAssessment>>,
  butir44Data: Butir44Data,
  documents: GeneratedEvidencePackage[]
) {
  const list = INSTRUMENT_BUTIR.filter((b) => b.komponenId === komponenId);
  const scores = list.map((b) => computeButirScore(b, assessments[b.id], butir44Data));
  const avgPersen =
    scores.length > 0 ? scores.reduce((acc, s) => acc + s.persentase, 0) / scores.length : 0;
  const totalTerpenuhi = scores.reduce((acc, s) => acc + s.terpenuhiCount, 0);
  const totalKriteria = scores.reduce((acc, s) => acc + s.totalKriteria, 0);
  const docCount = documents.filter((d) => list.some((b) => b.id === d.butirId)).length;

  return {
    jumlahButir: list.length,
    avgPersen,
    totalTerpenuhi,
    totalKriteria,
    docCount,
  };
}

import { GeneratedDocumentSection } from '../types/accreditation';

export function sanitizePlainText(value: unknown, preserveParagraphBreaks = false): string {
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

export function tryParseExternalJson(rawInput: string): Record<string, unknown> | null {
  const stripped = rawInput
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!stripped) {
    return null;
  }

  const attempts: string[] = [stripped];
  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const slice = stripped.slice(firstBrace, lastBrace + 1);
    attempts.push(slice);
    attempts.push(slice.replace(/,\s*([}\]])/g, '$1'));
  }

  for (const candidate of attempts) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}

export function sanitizeSections(rawSections: unknown): GeneratedDocumentSection[] {
  if (!Array.isArray(rawSections)) {
    return [];
  }

  return rawSections
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((bagian) => {
      const rawParas = bagian.isiParagraf ?? bagian.paragraf;
      const isiParagraf = Array.isArray(rawParas)
        ? rawParas.map((p) => sanitizePlainText(p)).filter(Boolean)
        : typeof rawParas === 'string' && rawParas.trim()
        ? [sanitizePlainText(rawParas)]
        : [];

      const poin = Array.isArray(bagian.poin)
        ? bagian.poin
            .map((pt) => sanitizePlainText(pt).replace(/^[-•]\s+/, '').trim())
            .filter(Boolean)
        : undefined;

      let tabel: { kolom: string[]; baris: string[][] } | undefined;
      if (bagian.tabel && typeof bagian.tabel === 'object') {
        const rawTabel = bagian.tabel as Record<string, unknown>;
        const kolom = Array.isArray(rawTabel.kolom)
          ? rawTabel.kolom.map((col) => sanitizePlainText(col)).filter(Boolean)
          : [];
        const baris = Array.isArray(rawTabel.baris)
          ? rawTabel.baris
              .filter((row): row is unknown[] => Array.isArray(row))
              .map((row) => row.map((cell) => sanitizePlainText(cell)))
          : [];
        if (kolom.length > 0) {
          tabel = { kolom, baris };
        }
      }

      return {
        judulBagian: sanitizePlainText(bagian.judulBagian ?? bagian.judul) || 'Bagian Dokumen',
        isiParagraf,
        ...(poin && poin.length > 0 ? { poin } : {}),
        ...(tabel ? { tabel } : {}),
      };
    });
}

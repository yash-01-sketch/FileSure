import { formatCurrency, formatDateShort, formatFyLabel, formatRawAmount } from './formatters';
import {
  AnalysisResult,
  CapitalSummary,
  DataIssue,
  DirectorRecord,
  FilingCategory,
  LoanRecord,
  NormalizedFiling,
  RawCompanyPayload,
  RawFiling,
  YearSummary,
} from './types';

function parseDateFlexible(value: unknown): {
  iso: string | null;
  valid: boolean;
  wasFixed: boolean;
  raw: string | null;
} {
  if (typeof value !== 'string' || !value.trim()) {
    return { iso: null, valid: false, wasFixed: false, raw: value == null ? null : String(value) };
  }
  const trimmed = value.trim();

  // Standard ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (isValidCalendarDate(Number(y), Number(m), Number(d))) {
      return { iso: `${y}-${m}-${d}`, valid: true, wasFixed: false, raw: trimmed };
    }
    return { iso: null, valid: false, wasFixed: false, raw: trimmed };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { iso, valid: true, wasFixed: true, raw: trimmed };
    }
    return { iso: null, valid: false, wasFixed: false, raw: trimmed };
  }

  // YYYY/MM/DD
  const ymdSlash = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(trimmed);
  if (ymdSlash) {
    const y = Number(ymdSlash[1]);
    const m = Number(ymdSlash[2]);
    const d = Number(ymdSlash[3]);
    if (isValidCalendarDate(y, m, d)) {
      const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { iso, valid: true, wasFixed: true, raw: trimmed };
    }
  }

  // Fallback for full ISO timestamps
  const dt = new Date(trimmed);
  if (!Number.isNaN(dt.getTime())) {
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    return {
      iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      valid: true,
      wasFixed: true,
      raw: trimmed,
    };
  }

  return { iso: null, valid: false, wasFixed: false, raw: trimmed };
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1850 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function dateToFy(iso: string): string {
  const [yStr, mStr] = iso.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

function parseFyStart(fy: string): number | null {
  const match = /^(\d{4})-(\d{2})$/.exec(fy.trim());
  if (!match) return null;
  return Number(match[1]);
}

function fyFromStart(startYear: number): string {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

function normalizeUnit(unit: unknown): { normalized: string | null; factor: number | null; raw: string | null } {
  if (typeof unit !== 'string' || !unit.trim()) {
    return { normalized: null, factor: null, raw: null };
  }
  const raw = unit.trim();
  const key = raw.toLowerCase();
  if (key === 'rupees' || key === 'rupee' || key === 'inr' || key === 'rs') {
    return { normalized: 'rupees', factor: 1, raw };
  }
  if (key === 'thousands' || key === 'thousand' || key === 'k') {
    return { normalized: 'thousands', factor: 1_000, raw };
  }
  if (key === 'lakhs' || key === 'lakh' || key === 'lacs' || key === 'lac' || key === 'l') {
    return { normalized: 'lakhs', factor: 100_000, raw };
  }
  if (key === 'crores' || key === 'crore' || key === 'cr') {
    return { normalized: 'crores', factor: 10_000_000, raw };
  }
  if (key === 'millions' || key === 'million' || key === 'mn') {
    return { normalized: 'millions', factor: 1_000_000, raw };
  }
  return { normalized: null, factor: null, raw };
}

function categorizeForm(form: string): FilingCategory {
  const lower = form.toLowerCase();
  if (lower.includes('incorporat')) return 'Incorporation';
  if (lower.includes('account') || lower.includes('aoc-4') || lower.includes('financial')) return 'Accounts';
  if (lower.includes('annual return') || lower.includes('mgt-7')) return 'Annual return';
  if (lower.includes('allotment') || lower.includes('share') || lower.includes('pas-3')) return 'Share allotment';
  if (lower.includes('loan') || lower.includes('charge') || lower.includes('chg')) return 'Loan';
  if (lower.includes('director') || lower.includes('dir-12')) return 'Director';
  return 'Other';
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const cleaned = value.replace(/,/g, '').trim();
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  return null;
}

function daysBetween(isoA: string, isoB: string): number {
  const a = Date.parse(`${isoA}T00:00:00Z`);
  const b = Date.parse(`${isoB}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

function sequenceNum(id: string): number | null {
  const m = /(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

export function extractJsonErrorLocation(
  input: string,
  errorMessage: string
): { line: number; column: number; snippet: { lineNumber: number; text: string; isErrorLine: boolean }[] } | undefined {
  let line: number | null = null;
  let column: number | null = null;

  const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(errorMessage);
  if (lineColMatch) {
    line = Number(lineColMatch[1]);
    column = Number(lineColMatch[2]);
  } else {
    const posMatch = /position\s+(\d+)/i.exec(errorMessage);
    if (posMatch) {
      const pos = Math.min(Number(posMatch[1]), input.length);
      const before = input.slice(0, pos);
      const parts = before.split('\n');
      line = parts.length;
      column = parts[parts.length - 1].length + 1;
    }
  }

  if (line === null || line < 1) return undefined;

  const allLines = input.split('\n');
  const clampedLine = Math.min(line, allLines.length);
  const start = Math.max(1, clampedLine - 1);
  const end = Math.min(allLines.length, clampedLine + 1);
  const snippet: { lineNumber: number; text: string; isErrorLine: boolean }[] = [];

  for (let ln = start; ln <= end; ln++) {
    snippet.push({
      lineNumber: ln,
      text: allLines[ln - 1] ?? '',
      isErrorLine: ln === clampedLine,
    });
  }

  return { line: clampedLine, column: column ?? 1, snippet };
}

export function analyzeJsonInput(input: string): AnalysisResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      ok: false,
      kind: 'empty_input',
      title: 'No JSON data provided',
      message: 'Paste a company filings JSON document, upload a .json file, or load the sample record to view its story.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to parse JSON syntax.';
    return {
      ok: false,
      kind: 'invalid_json',
      title: 'That doesn’t look like valid JSON',
      message: 'Check for missing commas, quotes, or brackets and try again.',
      details: msg,
      errorLocation: extractJsonErrorLocation(trimmed, msg),
    };
  }

  return analyzeCompanyPayload(parsed);
}

export function analyzeCompanyPayload(parsed: unknown): AnalysisResult {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      kind: 'invalid_structure',
      title: 'Unexpected JSON structure',
      message: 'Expected a JSON object with a "company" name and a "filings" array.',
      details: 'Root value must be a JSON object ({ ... }), not an array or primitive.',
    };
  }

  const obj = parsed as RawCompanyPayload;
  if (!Array.isArray(obj.filings)) {
    return {
      ok: false,
      kind: 'invalid_structure',
      title: 'Missing "filings" list',
      message: 'Add a "filings" array containing the company’s MCA filing records.',
      details:
        obj.filings === undefined
          ? 'Property "filings" was not found on the root object.'
          : `Expected "filings" to be an array, but received ${typeof obj.filings}.`,
    };
  }

  const companyName =
    typeof obj.company === 'string' && obj.company.trim()
      ? obj.company.trim()
      : 'Unnamed Company';
  const sourceNote = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : null;

  if (obj.filings.length === 0) {
    return {
      ok: false,
      kind: 'empty_input',
      title: `No filings recorded for ${companyName}`,
      message: 'The filings list is empty. Upload a populated JSON file or switch back to the sample company to see a full timeline and charts.',
    };
  }

  const issues: DataIssue[] = [];
  const pushIssue = (issue: DataIssue) => {
    issues.push(issue);
  };

  // Step 1: Parse and normalize every row safely
  const records: NormalizedFiling[] = [];
  const malformedRows: string[] = [];

  obj.filings.forEach((rawRow, idx) => {
    if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
      malformedRows.push(`Row #${idx + 1}`);
      return;
    }

    const raw = rawRow as RawFiling;
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `ROW-${idx + 1}`;
    const form = typeof raw.form === 'string' && raw.form.trim() ? raw.form.trim() : 'Unknown form';
    const category = categorizeForm(form);
    const parsedDate = parseDateFlexible(raw.filed);
    const explicitFy =
      typeof raw.financial_year === 'string' && /^\d{4}-\d{2}$/.test(raw.financial_year.trim())
        ? raw.financial_year.trim()
        : null;

    const effectiveYear = explicitFy ?? (parsedDate.iso ? dateToFy(parsedDate.iso) : 'Undated');
    const unitInfo = normalizeUnit(raw.unit);
    const rawRev = toFiniteNumber(raw.revenue);
    const rawProf = toFiniteNumber(raw.profit);

    let revenueInr: number | null = null;
    let profitInr: number | null = null;
    let isMalformed = false;
    let malformedReason: string | undefined;

    if (category === 'Accounts') {
      if (rawRev !== null && unitInfo.factor !== null) {
        revenueInr = rawRev * unitInfo.factor;
      } else if (rawRev !== null && unitInfo.factor === null) {
        isMalformed = true;
        malformedReason = unitInfo.raw
          ? `Unrecognized currency unit "${unitInfo.raw}".`
          : 'Missing currency unit on accounts filing.';
      }
      if (rawProf !== null && unitInfo.factor !== null) {
        profitInr = rawProf * unitInfo.factor;
      }
      if (rawRev === null) {
        isMalformed = true;
        malformedReason = 'Missing or non-numeric revenue figure.';
      }
    }

    if (!parsedDate.valid) {
      isMalformed = true;
      malformedReason = malformedReason ?? `Could not parse filing date "${parsedDate.raw ?? 'empty'}".`;
    }

    const directors = Array.isArray(raw.directors)
      ? raw.directors.filter((d): d is string => typeof d === 'string' && Boolean(d.trim())).map((d) => d.trim())
      : undefined;

    const shares = toFiniteNumber(raw.shares);
    const raisedInr = toFiniteNumber(raw.raised_inr);
    const impliedSharePriceInr =
      shares && shares > 0 && raisedInr !== null && raisedInr > 0 ? raisedInr / shares : null;

    // Late filing check for Accounts (Indian statutory cutoff for private cos is roughly Oct 30, i.e., 213 days after Mar 31)
    let isLateFiling = false;
    let daysAfterFyEnd: number | null = null;
    if (category === 'Accounts' && explicitFy && parsedDate.iso) {
      const fyStart = parseFyStart(explicitFy);
      if (fyStart !== null) {
        const fyEndIso = `${fyStart + 1}-03-31`;
        daysAfterFyEnd = daysBetween(fyEndIso, parsedDate.iso);
        if (daysAfterFyEnd > 220) {
          isLateFiling = true;
        }
      }
    }

    records.push({
      uid: `${id}__${idx}`,
      sourceIndex: idx,
      id,
      form,
      category,
      rawFiled: parsedDate.raw,
      filedIso: parsedDate.iso,
      filedDateValid: parsedDate.valid,
      dateFormatFixed: parsedDate.wasFixed,
      financialYear: explicitFy,
      effectiveYear,
      raw,
      isDuplicate: false,
      isSuperseded: false,
      isRevised: typeof raw.note === 'string' && raw.note.toLowerCase().includes('revis'),
      isExcluded: false,
      isMalformed,
      malformedReason,
      rawUnit: unitInfo.raw,
      unitNormalized: unitInfo.normalized,
      rawRevenue: rawRev,
      rawProfit: rawProf,
      revenueInr,
      profitInr,
      isLateFiling,
      daysAfterFyEnd,
      directors,
      capitalInr: toFiniteNumber(raw.capital_inr),
      shareholders: toFiniteNumber(raw.shareholders),
      shares,
      raisedInr,
      impliedSharePriceInr,
      lender: typeof raw.lender === 'string' && raw.lender.trim() ? raw.lender.trim() : null,
      amountInr: toFiniteNumber(raw.amount_inr),
      directorName: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null,
      note: typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : null,
      issueIds: [],
    });
  });

  if (malformedRows.length > 0) {
    pushIssue({
      id: 'issue-malformed-rows',
      severity: 'action',
      code: 'Skipped rows',
      title: `${malformedRows.length} unreadable row${malformedRows.length > 1 ? 's' : ''} skipped`,
      found: `Entries at ${malformedRows.slice(0, 5).join(', ')}${malformedRows.length > 5 ? '…' : ''} were not valid JSON objects.`,
      whyItMatters: 'Non-object entries cannot be mapped to dates, forms, or financial figures.',
      howHandled: 'Skipped safely while keeping every valid filing intact.',
      filingIds: [],
    });
  }

  // Flag any invalid dates / missing units on parsed rows
  records.forEach((rec) => {
    if (rec.isMalformed && rec.malformedReason) {
      const issueId = `issue-malformed-${rec.uid}`;
      rec.issueIds.push(issueId);
      pushIssue({
        id: issueId,
        severity: 'action',
        code: 'Invalid field',
        title: `Problem in filing ${rec.id} (${rec.form})`,
        found: rec.malformedReason,
        whyItMatters: 'Missing or invalid dates and units prevent accurate totals and timelines.',
        howHandled: 'Kept visible in the filing register for manual inspection; excluded from affected calculations.',
        filingIds: [rec.id],
        financialYear: rec.effectiveYear !== 'Undated' ? rec.effectiveYear : undefined,
      });
    }
  });

  // Step 2: Detect inconsistent date formats that we normalized
  const fixedDateRecords = records.filter((r) => r.dateFormatFixed);
  if (fixedDateRecords.length > 0) {
    const issueId = 'issue-date-format';
    fixedDateRecords.forEach((r) => r.issueIds.push(issueId));
    const examples = fixedDateRecords
      .slice(0, 3)
      .map((r) => `${r.id}: "${r.rawFiled}" → ${r.filedIso}`)
      .join('; ');
    pushIssue({
      id: issueId,
      severity: 'normalized',
      code: 'Date format',
      title: `${fixedDateRecords.length} filing date${fixedDateRecords.length > 1 ? 's' : ''} used a non-standard format`,
      found: `Mixed date format detected (${examples}).`,
      whyItMatters: 'Day/month/year strings like "29/10/2019" sort incorrectly as text and can be misread as US dates.',
      howHandled: 'Standardized all valid dates to ISO format (YYYY-MM-DD) for accurate chronological sorting.',
      filingIds: fixedDateRecords.map((r) => r.id),
      financialYear: fixedDateRecords[0].effectiveYear !== 'Undated' ? fixedDateRecords[0].effectiveYear : undefined,
    });
  }

  // Step 3: Deduplicate identical filing IDs
  const byId = new Map<string, NormalizedFiling[]>();
  records.forEach((r) => {
    const list = byId.get(r.id) ?? [];
    list.push(r);
    byId.set(r.id, list);
  });

  byId.forEach((group, id) => {
    if (group.length <= 1) return;
    // Prefer the record that already used ISO date format, otherwise the first one
    const canonical = group.find((g) => !g.dateFormatFixed && g.filedDateValid) ?? group[0];
    group.forEach((item) => {
      if (item.uid === canonical.uid) return;
      const samePayload =
        item.form === canonical.form &&
        item.filedIso === canonical.filedIso &&
        item.financialYear === canonical.financialYear &&
        item.revenueInr === canonical.revenueInr &&
        item.profitInr === canonical.profitInr;

      item.isDuplicate = true;
      item.duplicateOfUid = canonical.uid;
      item.isExcluded = true;
      item.excludeReason = samePayload
        ? `Duplicate of ${canonical.id} (same figures & date)`
        : `Duplicate ID ${canonical.id} — conflicting payload`;

      const issueId = `issue-dup-${item.uid}`;
      item.issueIds.push(issueId);
      canonical.issueIds.push(issueId);

      pushIssue({
        id: issueId,
        severity: samePayload ? 'normalized' : 'action',
        code: samePayload ? 'Duplicate' : 'Duplicate conflict',
        title: samePayload
          ? `Duplicate record removed for ${id} (${canonical.financialYear ?? canonical.form})`
          : `Conflicting duplicate entries share ID ${id}`,
        found: samePayload
          ? `${id} appears ${group.length} times with identical numbers (${formatRawAmount(canonical.rawRevenue, canonical.rawUnit)} revenue, filed ${formatDateShort(canonical.filedIso)}). One copy used "${item.rawFiled}" and the other "${canonical.rawFiled}".`
          : `${id} appears multiple times with differing values. Review the original MCA receipt before relying on totals.`,
        whyItMatters: samePayload
          ? 'Counting a filing twice inflates filing counts and can clutter annual comparisons.'
          : 'Two conflicting entries with the same filing ID may indicate an extraction error.',
        howHandled: samePayload
          ? `Merged to a single record using the ISO-dated entry (${canonical.filedIso}); the duplicate stays viewable in the register.`
          : `Kept the first valid entry in charts and flagged both records for review.`,
        filingIds: [id],
        financialYear: canonical.effectiveYear !== 'Undated' ? canonical.effectiveYear : undefined,
      });
    });
  });

  // Step 4: Handle revised / multiple Accounts filings for the same financial year
  const activeAccountsByFy = new Map<string, NormalizedFiling[]>();
  records
    .filter((r) => !r.isDuplicate && r.category === 'Accounts' && r.financialYear && r.revenueInr !== null)
    .forEach((r) => {
      const fy = r.financialYear!;
      const list = activeAccountsByFy.get(fy) ?? [];
      list.push(r);
      activeAccountsByFy.set(fy, list);
    });

  activeAccountsByFy.forEach((list, fy) => {
    if (list.length <= 1) return;
    // Sort so the latest / revised filing wins
    const sorted = [...list].sort((a, b) => {
      if (a.isRevised !== b.isRevised) return a.isRevised ? -1 : 1;
      if (a.filedIso && b.filedIso && a.filedIso !== b.filedIso) return b.filedIso.localeCompare(a.filedIso);
      return b.sourceIndex - a.sourceIndex;
    });

    const winner = sorted[0];
    const previous = sorted[1];

    if (previous) {
      winner.revisionDiff = {
        previousId: previous.id,
        previousRevenueInr: previous.revenueInr ?? null,
        previousProfitInr: previous.profitInr ?? null,
        revenueDeltaInr:
          winner.revenueInr != null && previous.revenueInr != null
            ? winner.revenueInr - previous.revenueInr
            : null,
        profitDeltaInr:
          winner.profitInr != null && previous.profitInr != null
            ? winner.profitInr - previous.profitInr
            : null,
      };
    }

    sorted.slice(1).forEach((older) => {
      older.isSuperseded = true;
      older.supersededByUid = winner.uid;
      older.isExcluded = true;
      older.excludeReason = `Superseded by revised filing ${winner.id}`;

      const issueId = `issue-revised-${fy}-${older.id}`;
      older.issueIds.push(issueId);
      winner.issueIds.push(issueId);

      const revDelta =
        winner.revenueInr != null && older.revenueInr != null
          ? formatCurrency(winner.revenueInr - older.revenueInr, 'lakhs', { showSign: true })
          : '—';
      const profDelta =
        winner.profitInr != null && older.profitInr != null
          ? formatCurrency(winner.profitInr - older.profitInr, 'lakhs', { showSign: true })
          : '—';

      pushIssue({
        id: issueId,
        severity: 'normalized',
        code: 'Revised',
        title: `Revised accounts replace earlier ${formatFyLabel(fy)} filing`,
        found: `${older.id} (filed ${formatDateShort(older.filedIso)}) reported ${formatRawAmount(older.rawRevenue, older.rawUnit)} revenue and ${formatRawAmount(older.rawProfit, older.rawUnit)} profit. ${winner.id}${winner.note ? ` ("${winner.note}")` : ''} filed ${formatDateShort(winner.filedIso)} changed revenue by ${revDelta} and profit by ${profDelta}.`,
        whyItMatters: 'Mixing both filings or accidentally picking the original version gives outdated figures.',
        howHandled: `Using revised filing ${winner.id} as authoritative across all charts and totals; ${older.id} is preserved as superseded in the timeline and register.`,
        filingIds: [older.id, winner.id],
        financialYear: fy,
      });
    });
  });

  // Step 5: Detect mixed reporting units across Accounts filings
  const uniqueUnits = new Set<string>();
  const unitExamples: string[] = [];
  records
    .filter((r) => !r.isExcluded && r.category === 'Accounts' && r.unitNormalized)
    .forEach((r) => {
      if (!uniqueUnits.has(r.unitNormalized!)) {
        uniqueUnits.add(r.unitNormalized!);
        unitExamples.push(`${r.unitNormalized} (${formatFyLabel(r.effectiveYear)})`);
      }
    });

  if (uniqueUnits.size > 1) {
    const issueId = 'issue-mixed-units';
    pushIssue({
      id: issueId,
      severity: 'normalized',
      code: 'Mixed units',
      title: `Financials were filed in ${uniqueUnits.size} different currency units`,
      found: `Accounts mix ${unitExamples.join(', ')}.`,
      whyItMatters: 'Plotting raw numbers directly makes ₹18.4 lakh (filed as 1,840,000) dwarf ₹6.38 crore (filed as 6.38).',
      howHandled: 'Converted every amount to exact rupees internally. Use the display unit switcher above to view figures in Lakhs, Crores, or full INR.',
      filingIds: records
        .filter((r) => !r.isExcluded && r.category === 'Accounts')
        .map((r) => r.id),
    });
  }

  // Step 6: Detect suspected 100× unit-label typo (lakhs vs crores)
  const canonicalAccounts = records
    .filter((r) => !r.isExcluded && r.category === 'Accounts' && r.financialYear && r.revenueInr != null && r.revenueInr > 0)
    .sort((a, b) => (parseFyStart(a.financialYear!) ?? 0) - (parseFyStart(b.financialYear!) ?? 0));

  let hasSuspectedUnitTypo = false;
  let unitTypoYear: string | null = null;
  let unitTypoDetail: string | null = null;

  for (let i = 1; i < canonicalAccounts.length; i++) {
    const prev = canonicalAccounts[i - 1];
    const curr = canonicalAccounts[i];
    const next = canonicalAccounts[i + 1];

    if (
      curr.unitNormalized === 'lakhs' &&
      prev.revenueInr &&
      curr.revenueInr &&
      prev.revenueInr > 0 &&
      curr.revenueInr > 0
    ) {
      const scaledRev = curr.revenueInr * 100; // What it would be if unit were crores instead of lakhs
      const scaledPrevRatio = scaledRev / prev.revenueInr;
      const rawPrevRatio = curr.revenueInr / prev.revenueInr;

      const fitsNext =
        !next ||
        !next.revenueInr ||
        (next.revenueInr / scaledRev >= 0.4 && next.revenueInr / scaledRev <= 3.0);

      if (rawPrevRatio < 0.05 && scaledPrevRatio >= 0.4 && scaledPrevRatio <= 3.0 && fitsNext) {
        curr.suspectedUnitTypo = true;
        curr.suspectedUnitFrom = 'lakhs';
        curr.suspectedUnitTo = 'crores';
        curr.suggestedRevenueInr = scaledRev;
        curr.suggestedProfitInr = curr.profitInr != null ? curr.profitInr * 100 : null;

        hasSuspectedUnitTypo = true;
        unitTypoYear = curr.financialYear!;
        unitTypoDetail = `${formatRawAmount(curr.rawRevenue, curr.rawUnit)} in ${formatFyLabel(curr.financialYear!)} drops ${Math.round((1 - rawPrevRatio) * 1000) / 10}% from the prior year, yet matches the surrounding trend if read as ${curr.rawRevenue} crores (${formatCurrency(scaledRev, 'crores')}).`;

        const issueId = `issue-unit-typo-${curr.id}`;
        curr.issueIds.push(issueId);
        pushIssue({
          id: issueId,
          severity: 'action',
          code: 'Likely unit typo',
          title: `${formatFyLabel(curr.financialYear!)} unit may be crores, not lakhs (${curr.id})`,
          found: `${curr.id} is labelled "lakhs" with revenue ${curr.rawRevenue} (${formatCurrency(curr.revenueInr, 'lakhs')}) and profit ${curr.rawProfit} (${formatCurrency(curr.profitInr, 'lakhs')}). Prior year (${formatFyLabel(prev.financialYear!)}) was ${formatCurrency(prev.revenueInr, 'crores')}${next ? ` and next year (${formatFyLabel(next.financialYear!)}) was ${formatCurrency(next.revenueInr, 'crores')}` : ''}.`,
          whyItMatters: 'A single lakhs-vs-crores typo makes a steadily growing company look like it collapsed by 98.6% overnight and then grew 126×.',
          howHandled: 'Never altered silently. Default view shows reported figures with a dashed outline for the ×100 crore hypothesis; use the toggle above the chart to compare both views.',
          filingIds: [curr.id],
          financialYear: curr.financialYear!,
        });
      }
    }
  }

  // Step 7: Reconstruct Loans & detect impossible chronology (repaid before registered)
  const loans: LoanRecord[] = [];
  const loanEvents = records.filter((r) => !r.isExcluded && r.category === 'Loan');
  const regByKey = new Map<string, NormalizedFiling[]>();
  const repByKey = new Map<string, NormalizedFiling[]>();

  loanEvents.forEach((ev) => {
    const key = `${(ev.lender ?? 'Unknown lender').toLowerCase()}__${ev.amountInr ?? 'unknown'}`;
    if (ev.form.toLowerCase().includes('repaid') || ev.form.toLowerCase().includes('satisf')) {
      const list = repByKey.get(key) ?? [];
      list.push(ev);
      repByKey.set(key, list);
    } else {
      const list = regByKey.get(key) ?? [];
      list.push(ev);
      regByKey.set(key, list);
    }
  });

  const allLoanKeys = new Set([...regByKey.keys(), ...repByKey.keys()]);
  allLoanKeys.forEach((key) => {
    const regs = regByKey.get(key) ?? [];
    const reps = repByKey.get(key) ?? [];
    const count = Math.max(regs.length, reps.length);

    for (let i = 0; i < count; i++) {
      const reg = regs[i] ?? null;
      const rep = reps[i] ?? null;
      const lender = reg?.lender ?? rep?.lender ?? 'Unknown lender';
      const amountInr = reg?.amountInr ?? rep?.amountInr ?? null;

      let status: LoanRecord['status'] = rep ? 'Repaid' : 'Active';
      let conflictNote: string | undefined;

      if (reg?.filedIso && rep?.filedIso && rep.filedIso < reg.filedIso) {
        status = 'Date conflict';
        const diffDays = daysBetween(rep.filedIso, reg.filedIso);
        const regSeq = sequenceNum(reg.id);
        const repSeq = sequenceNum(rep.id);
        const seqHint =
          regSeq !== null && repSeq !== null && repSeq > regSeq
            ? ` Even though ${rep.id} has a later filing sequence ID than ${reg.id}, its date (${formatDateShort(rep.filedIso)}) is ${diffDays} days earlier.`
            : ` Its date (${formatDateShort(rep.filedIso)}) is ${diffDays} days earlier than registration.`;

        conflictNote = `Repayment recorded before loan registration.${seqHint}`;
        reg.loanConflict = true;
        rep.loanConflict = true;

        const issueId = `issue-loan-date-${rep.id}`;
        reg.issueIds.push(issueId);
        rep.issueIds.push(issueId);

        pushIssue({
          id: issueId,
          severity: 'action',
          code: 'Date conflict',
          title: `Loan repaid before it was registered (${rep.id})`,
          found: `${lender} loan of ${formatCurrency(amountInr, 'crores')} was registered on ${formatDateShort(reg.filedIso)} (${reg.id}), yet marked repaid on ${formatDateShort(rep.filedIso)} (${rep.id}) — ${diffDays} days earlier.${regSeq && repSeq && repSeq > regSeq ? ` Filing sequence ID ${rep.id} sits after ${reg.id} (between 2022–23 filings), suggesting a likely date typo on the repayment entry.` : ''}`,
          whyItMatters: 'Lenders and lawyers cannot confirm whether the charge is genuinely satisfied without checking the original MCA CHG-4 filing.',
          howHandled: 'Preserved exact filed date without guessing a replacement year. Loan status is marked "Date conflict" until verified.',
          filingIds: [reg.id, rep.id],
          financialYear: rep.effectiveYear !== 'Undated' ? rep.effectiveYear : undefined,
        });
      }

      loans.push({
        lender,
        amountInr,
        registeredDate: reg?.filedIso ?? null,
        registeredId: reg?.id ?? null,
        repaidDate: rep?.filedIso ?? null,
        repaidId: rep?.id ?? null,
        status,
        conflictNote,
      });
    }
  });

  // Step 8: Late accounts filing note (skip revised filings updating an earlier submission)
  const lateAccounts = records.filter(
    (r) => !r.isExcluded && !r.isRevised && r.category === 'Accounts' && r.isLateFiling
  );
  if (lateAccounts.length > 0) {
    const issueId = 'issue-late-filing';
    lateAccounts.forEach((r) => r.issueIds.push(issueId));
    const listStr = lateAccounts
      .map((r) => `${r.id} (${formatFyLabel(r.effectiveYear)}, filed ${formatDateShort(r.filedIso)})`)
      .join(', ');
    pushIssue({
      id: issueId,
      severity: 'normalized',
      code: 'Late filing',
      title: `${lateAccounts.length} accounts filing${lateAccounts.length > 1 ? 's' : ''} submitted after the usual October window`,
      found: `Filed well past the typical late-October deadline: ${listStr}.`,
      whyItMatters: 'Late filings can signal an extension (such as COVID-era relief for FY 2019-20) or compliance delay.',
      howHandled: 'Kept in its correct financial year (not the calendar year of filing) so annual performance matches actual operations.',
      filingIds: lateAccounts.map((r) => r.id),
      financialYear: lateAccounts[0].effectiveYear,
    });
  }

  // Step 9: Reconstruct directors
  const directorMap = new Map<string, DirectorRecord>();
  const chronologicalActive = [...records]
    .filter((r) => !r.isExcluded && r.filedIso)
    .sort((a, b) => a.filedIso!.localeCompare(b.filedIso!) || a.sourceIndex - b.sourceIndex);

  chronologicalActive.forEach((r) => {
    if (r.category === 'Incorporation' && r.directors) {
      r.directors.forEach((name) => {
        directorMap.set(name, {
          name,
          role: 'Founder',
          joinedDate: r.filedIso,
          leftDate: null,
          status: 'Active',
          filingIds: [r.id],
        });
      });
    } else if (r.category === 'Director' && r.directorName) {
      const name = r.directorName;
      const isLeave = r.form.toLowerCase().includes('left') || r.form.toLowerCase().includes('resign') || r.form.toLowerCase().includes('cessation');
      const existing = directorMap.get(name);
      if (isLeave) {
        if (existing) {
          existing.leftDate = r.filedIso;
          existing.status = 'Resigned';
          existing.filingIds.push(r.id);
        } else {
          directorMap.set(name, {
            name,
            role: 'Appointed',
            joinedDate: null,
            leftDate: r.filedIso,
            status: 'Resigned',
            filingIds: [r.id],
          });
        }
      } else {
        if (existing) {
          existing.joinedDate = existing.joinedDate ?? r.filedIso;
          existing.leftDate = null;
          existing.status = 'Active';
          existing.filingIds.push(r.id);
        } else {
          directorMap.set(name, {
            name,
            role: 'Appointed',
            joinedDate: r.filedIso,
            leftDate: null,
            status: 'Active',
            filingIds: [r.id],
          });
        }
      }
    }
  });
  const directors = Array.from(directorMap.values());

  // Step 10: Capital & Shareholder summary
  const incRecord = chronologicalActive.find((r) => r.category === 'Incorporation');
  const allotments = chronologicalActive.filter((r) => r.category === 'Share allotment');
  const totalRaisedInr = allotments.reduce((sum, r) => sum + (r.raisedInr ?? 0), 0);
  const totalAllottedShares = allotments.reduce((sum, r) => sum + (r.shares ?? 0), 0);
  const annualReturnsSorted = chronologicalActive
    .filter((r) => r.category === 'Annual return' && r.shareholders !== null)
    .sort((a, b) => (parseFyStart(a.effectiveYear) ?? 0) - (parseFyStart(b.effectiveYear) ?? 0));

  const capital: CapitalSummary = {
    incorporationCapitalInr: incRecord?.capitalInr ?? null,
    incorporationDate: incRecord?.filedIso ?? null,
    totalRaisedInr,
    totalAllottedShares,
    totalCommittedInr: (incRecord?.capitalInr ?? 0) + totalRaisedInr,
    initialShareholders: annualReturnsSorted[0]?.shareholders ?? null,
    initialShareholdersYear: annualReturnsSorted[0]?.effectiveYear ?? null,
    latestShareholders: annualReturnsSorted[annualReturnsSorted.length - 1]?.shareholders ?? null,
    latestShareholdersYear: annualReturnsSorted[annualReturnsSorted.length - 1]?.effectiveYear ?? null,
  };

  // Step 11: Build continuous year-by-year sequence (including missing years!)
  const fyStarts = new Set<number>();
  records.forEach((r) => {
    const start = parseFyStart(r.effectiveYear);
    if (start !== null) fyStarts.add(start);
  });

  const sortedStarts = Array.from(fyStarts).sort((a, b) => a - b);
  const minStart = sortedStarts[0];
  const maxStart = sortedStarts[sortedStarts.length - 1];

  const allContinuousYears: string[] = [];
  if (minStart !== undefined && maxStart !== undefined && maxStart - minStart <= 40) {
    for (let s = minStart; s <= maxStart; s++) {
      allContinuousYears.push(fyFromStart(s));
    }
  } else {
    sortedStarts.forEach((s) => allContinuousYears.push(fyFromStart(s)));
  }

  // Check for missing Accounts years & missing Annual return years across span
  const missingAccountYears: string[] = [];
  const missingReturnYears: string[] = [];

  const yearBuckets = new Map<string, NormalizedFiling[]>();
  allContinuousYears.forEach((fy) => yearBuckets.set(fy, []));
  records.forEach((r) => {
    const key = r.effectiveYear;
    const list = yearBuckets.get(key) ?? [];
    list.push(r);
    yearBuckets.set(key, list);
  });

  const rawYears: YearSummary[] = allContinuousYears.map((fy) => {
    const startYear = parseFyStart(fy) ?? 0;
    const yFilings = (yearBuckets.get(fy) ?? []).sort((a, b) => {
      if (a.filedIso && b.filedIso && a.filedIso !== b.filedIso) {
        return a.filedIso.localeCompare(b.filedIso);
      }
      return a.sourceIndex - b.sourceIndex;
    });

    const activeAccounts =
      yFilings.find((f) => !f.isExcluded && f.category === 'Accounts' && f.revenueInr !== null) ?? null;
    const supersededAccounts = yFilings.filter((f) => f.isSuperseded && f.category === 'Accounts');
    const annualReturn =
      yFilings.find((f) => !f.isExcluded && f.category === 'Annual return') ?? null;

    const isMissingFinancials = !activeAccounts;
    const isMissingAnnualReturn = !annualReturn;

    if (isMissingFinancials) missingAccountYears.push(fy);
    if (isMissingAnnualReturn) missingReturnYears.push(fy);

    const rev = activeAccounts?.revenueInr ?? null;
    const prof = activeAccounts?.profitInr ?? null;
    const sugRev = activeAccounts?.suspectedUnitTypo
      ? activeAccounts.suggestedRevenueInr ?? rev
      : rev;
    const sugProf = activeAccounts?.suspectedUnitTypo
      ? activeAccounts.suggestedProfitInr ?? prof
      : prof;

    return {
      financialYear: fy,
      startYear,
      isMissingFinancials,
      isMissingAnnualReturn,
      isFutureOrPartial: false,
      headline: '',
      narrative: '',
      filings: yFilings,
      activeAccounts,
      supersededAccounts,
      annualReturn,
      revenueInr: rev,
      profitInr: prof,
      suggestedRevenueInr: sugRev,
      suggestedProfitInr: sugProf,
      hasUnitTypo: Boolean(activeAccounts?.suspectedUnitTypo),
      hasLoanConflict: yFilings.some((f) => f.loanConflict),
      hasIssues: yFilings.some((f) => f.issueIds.length > 0),
      marginPct: rev && rev > 0 && prof !== null ? (prof / rev) * 100 : null,
      suggestedMarginPct: sugRev && sugRev > 0 && sugProf !== null ? (sugProf / sugRev) * 100 : null,
      yoyRevenuePct: null,
      suggestedYoyRevenuePct: null,
      shareholders: annualReturn?.shareholders ?? null,
      eventsSummary: [],
    };
  });

  // Compute YoY revenue growth & craft readable plain-English headlines and narratives
  let prevRev: number | null = null;
  let prevSugRev: number | null = null;
  let prevProfit: number | null = null;

  rawYears.forEach((yr, idx) => {
    if (yr.revenueInr !== null && prevRev !== null && prevRev > 0) {
      yr.yoyRevenuePct = ((yr.revenueInr - prevRev) / prevRev) * 100;
    }
    if (yr.suggestedRevenueInr !== null && prevSugRev !== null && prevSugRev > 0) {
      yr.suggestedYoyRevenuePct = ((yr.suggestedRevenueInr - prevSugRev) / prevSugRev) * 100;
    }

    const events: string[] = [];
    const activeInYear = yr.filings.filter((f) => !f.isExcluded);

    activeInYear.forEach((f) => {
      if (f.category === 'Incorporation') {
        events.push(
          `Incorporated on ${formatDateShort(f.filedIso)}${f.capitalInr ? ` with ${formatCurrency(f.capitalInr, 'lakhs')} capital` : ''}${f.directors?.length ? ` by ${f.directors.join(' and ')}` : ''}.`
        );
      } else if (f.category === 'Share allotment') {
        events.push(
          `Raised ${formatCurrency(f.raisedInr, 'lakhs')} by allotting ${(f.shares ?? 0).toLocaleString('en-IN')} shares${f.impliedSharePriceInr ? ` (₹${Math.round(f.impliedSharePriceInr).toLocaleString('en-IN')}/share)` : ''}.`
        );
      } else if (f.category === 'Loan') {
        const isRepaid = f.form.toLowerCase().includes('repaid');
        if (isRepaid) {
          events.push(
            f.loanConflict
              ? `Loan repayment to ${f.lender ?? 'lender'} (${formatCurrency(f.amountInr, 'crores')}) is dated ${formatDateShort(f.filedIso)} — before the loan was registered.`
              : `Repaid ${formatCurrency(f.amountInr, 'crores')} loan to ${f.lender ?? 'lender'}.`
          );
        } else {
          events.push(
            `Registered a ${formatCurrency(f.amountInr, 'crores')} loan with ${f.lender ?? 'lender'}.`
          );
        }
      } else if (f.category === 'Director') {
        const isLeave = f.form.toLowerCase().includes('left') || f.form.toLowerCase().includes('resign');
        events.push(
          `${f.directorName ?? 'A director'} ${isLeave ? 'stepped down from' : 'joined'} the board on ${formatDateShort(f.filedIso)}.`
        );
      } else if (f.category === 'Annual return' && f.shareholders !== null) {
        events.push(`Annual return lists ${f.shareholders} shareholder${f.shareholders === 1 ? '' : 's'}.`);
      }
    });
    yr.eventsSummary = events;

    // Headline + narrative synthesis
    if (yr.isMissingFinancials) {
      yr.headline = 'Gap in the public record';
      const extraCount = activeInYear.length;
      yr.narrative =
        extraCount > 0
          ? `No accounts or annual return appear for ${formatFyLabel(yr.financialYear)}, though ${extraCount} other event filing${extraCount === 1 ? ' falls' : 's fall'} in this year.`
          : `Neither accounts nor an annual return appear in this dataset for ${formatFyLabel(yr.financialYear)}. Check whether the filing was missed, delayed, or omitted from this export.`;
    } else if (yr.hasUnitTypo && yr.activeAccounts) {
      yr.headline = `Possible unit typo — check ${yr.activeAccounts.rawRevenue} lakhs vs crores`;
      yr.narrative = `Filed as ${formatCurrency(yr.revenueInr, 'lakhs')} revenue and ${formatCurrency(yr.profitInr, 'lakhs')} profit, which would be a sudden 99% drop. If the form’s unit was meant to be crores (${formatCurrency(yr.suggestedRevenueInr, 'crores')} revenue, ${formatCurrency(yr.suggestedProfitInr, 'lakhs')} profit), the company grew ${yr.suggestedYoyRevenuePct !== null ? `${yr.suggestedYoyRevenuePct.toFixed(1)}%` : 'steadily'} year-on-year.`;
    } else {
      const hasInc = activeInYear.some((f) => f.category === 'Incorporation');
      const hasAllotment = activeInYear.some((f) => f.category === 'Share allotment');
      const hasDirectorChange = activeInYear.some((f) => f.category === 'Director');
      const hasLoan = activeInYear.some((f) => f.category === 'Loan' && !f.form.toLowerCase().includes('repaid'));
      const profitVal = yr.profitInr ?? 0;

      if (hasInc && profitVal < 0) {
        yr.headline = 'First year in business and early setup loss';
      } else if (idx > 0 && prevProfit !== null && prevProfit < 0 && profitVal >= 0) {
        yr.headline = 'Breakthrough into profitability';
      } else if (profitVal < 0 && prevProfit !== null && prevProfit >= 0) {
        yr.headline = 'Revenue dipped and the business swung to a loss';
      } else if (hasAllotment) {
        yr.headline = 'Fresh equity raised as sales accelerated';
      } else if (hasLoan && hasDirectorChange) {
        yr.headline = 'Loan registered alongside a board transition';
      } else if (yr.supersededAccounts.length > 0) {
        yr.headline = 'Rebound year, later revised in December';
      } else if (yr.yoyRevenuePct !== null && yr.yoyRevenuePct > 40) {
        yr.headline = 'Sharp expansion in revenue and profit';
      } else if (idx === rawYears.length - 1 && profitVal > 0) {
        yr.headline = 'Strongest reported year on record';
      } else if (profitVal > 0) {
        yr.headline = 'Steady profitable growth';
      } else {
        yr.headline = 'Loss-making year';
      }

      const parts: string[] = [];
      parts.push(
        `Revenue came in at ${formatCurrency(yr.revenueInr, yr.revenueInr && yr.revenueInr >= 10_000_000 ? 'crores' : 'lakhs')}${
          yr.yoyRevenuePct !== null
            ? ` (${yr.yoyRevenuePct >= 0 ? '+' : ''}${yr.yoyRevenuePct.toFixed(1)}% vs prior reported year)`
            : ''
        }, with a ${profitVal < 0 ? 'net loss' : 'net profit'} of ${formatCurrency(Math.abs(profitVal), Math.abs(profitVal) >= 10_000_000 ? 'crores' : 'lakhs')}${
          yr.marginPct !== null ? ` (${yr.marginPct.toFixed(1)}% margin)` : ''
        }.`
      );
      if (yr.supersededAccounts.length > 0 && yr.activeAccounts?.revisionDiff) {
        parts.push(
          `A revised filing (${yr.activeAccounts.id}) updated earlier accounts (${yr.activeAccounts.revisionDiff.previousId}).`
        );
      }
      if (yr.activeAccounts?.isLateFiling && !yr.activeAccounts.isRevised) {
        parts.push(`Accounts were filed later than usual, on ${formatDateShort(yr.activeAccounts.filedIso)}.`);
      }
      if (yr.isMissingFinancials === false && yr.annualReturn?.shareholders) {
        parts.push(`Annual return confirms ${yr.annualReturn.shareholders} shareholders.`);
      }
      yr.narrative = parts.join(' ');
    }

    if (yr.revenueInr !== null) prevRev = yr.revenueInr;
    if (yr.suggestedRevenueInr !== null) prevSugRev = yr.suggestedRevenueInr;
    if (yr.profitInr !== null) prevProfit = yr.profitInr;
  });

  // Add Missing Accounts and Missing Annual Returns issues after scanning continuous years
  if (missingAccountYears.length > 0) {
    pushIssue({
      id: 'issue-missing-accounts',
      severity: 'missing',
      code: 'Missing year',
      title: `No accounts filed for ${missingAccountYears.map(formatFyLabel).join(', ')}`,
      found: `${missingAccountYears.length} financial year${missingAccountYears.length > 1 ? 's have' : ' has'} no Accounts filing inside the ${formatFyLabel(allContinuousYears[0])} – ${formatFyLabel(allContinuousYears[allContinuousYears.length - 1])} span.`,
      whyItMatters: 'Missing financial years break year-on-year growth comparisons and should be flagged during lender or investor due diligence.',
      howHandled: 'Shown explicitly as a dashed gap on both the chart and timeline instead of hiding the break or interpolating fake numbers.',
      filingIds: [],
      financialYear: missingAccountYears[0],
    });
  }

  if (missingReturnYears.length > 0) {
    const shareholderGapText =
      capital.initialShareholders !== null &&
      capital.latestShareholders !== null &&
      capital.initialShareholders !== capital.latestShareholders
        ? ` Shareholder count also jumped from ${capital.initialShareholders} (${formatFyLabel(capital.initialShareholdersYear ?? '')}) to ${capital.latestShareholders} (${formatFyLabel(capital.latestShareholdersYear ?? '')}) without interim annual returns.`
        : '';

    pushIssue({
      id: 'issue-missing-returns',
      severity: 'missing',
      code: 'Incomplete returns',
      title: `Annual return absent for ${missingReturnYears.length} of ${allContinuousYears.length} years`,
      found: `Missing for ${missingReturnYears.map((y) => y).join(', ')}.${shareholderGapText}`,
      whyItMatters: 'Annual returns track shareholders, promoter holdings, and governance details between financial statements.',
      howHandled: 'Noted in each year’s summary without inventing shareholding figures for unfiled years.',
      filingIds: [],
    });
  }

  // Sort issues by severity: action -> missing -> normalized
  const sevOrder: Record<DataIssue['severity'], number> = { action: 0, missing: 1, normalized: 2 };
  issues.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

  const financialYears = rawYears.filter((y) => y.activeAccounts !== null);
  const firstFin = financialYears[0];
  const lastFin = financialYears[financialYears.length - 1];

  const spanLabel =
    allContinuousYears.length > 1
      ? `${formatFyLabel(allContinuousYears[0])} – ${formatFyLabel(allContinuousYears[allContinuousYears.length - 1])}`
      : allContinuousYears.length === 1
        ? formatFyLabel(allContinuousYears[0])
        : 'Undated filings';

  // Executive 1-minute summary
  const execParts: string[] = [];
  if (incRecord?.filedIso) {
    execParts.push(
      `Incorporated in ${incRecord.filedIso.slice(0, 4)}${
        capital.incorporationCapitalInr
          ? ` with ${formatCurrency(capital.incorporationCapitalInr, 'lakhs')} initial capital`
          : ''
      }, ${companyName} has ${
        firstFin && lastFin && firstFin.financialYear !== lastFin.financialYear
          ? `grown from ${formatCurrency(firstFin.revenueInr, 'lakhs')} revenue in ${formatFyLabel(firstFin.financialYear)} to ${formatCurrency(lastFin.revenueInr, lastFin.revenueInr && lastFin.revenueInr >= 10_000_000 ? 'crores' : 'lakhs')} in ${formatFyLabel(lastFin.financialYear)}`
          : lastFin
            ? `reported ${formatCurrency(lastFin.revenueInr, 'lakhs')} revenue in ${formatFyLabel(lastFin.financialYear)}`
            : 'no financial accounts on record yet'
      }.`
    );
  } else if (firstFin && lastFin) {
    execParts.push(
      `Across ${financialYears.length} reported financial years, revenue moved from ${formatCurrency(firstFin.revenueInr, 'lakhs')} to ${formatCurrency(lastFin.revenueInr, lastFin.revenueInr && lastFin.revenueInr >= 10_000_000 ? 'crores' : 'lakhs')}.`
    );
  }

  if (lastFin?.profitInr !== null && lastFin?.profitInr !== undefined) {
    execParts.push(
      `It ended ${formatFyLabel(lastFin.financialYear)} ${lastFin.profitInr >= 0 ? 'profitable at' : 'at a loss of'} ${formatCurrency(Math.abs(lastFin.profitInr), Math.abs(lastFin.profitInr) >= 10_000_000 ? 'crores' : 'lakhs')}${
        lastFin.marginPct !== null ? ` (${lastFin.marginPct.toFixed(1)}% margin)` : ''
      }.`
    );
  }

  const actionCount = issues.filter((i) => i.severity === 'action').length;
  if (actionCount > 0 || missingAccountYears.length > 0) {
    const flags: string[] = [];
    if (actionCount > 0) flags.push(`${actionCount} item${actionCount > 1 ? 's' : ''} needing verification`);
    if (missingAccountYears.length > 0) flags.push(`${missingAccountYears.length} missing year${missingAccountYears.length > 1 ? 's' : ''}`);
    execParts.push(`Automated checks flagged ${flags.join(' and ')} — explained plainly below.`);
  }

  const excludedFilingCount = records.filter((r) => r.isExcluded).length;

  return {
    ok: true,
    companyName,
    sourceNote,
    rawPayload: obj,
    rawFilingCount: obj.filings.length,
    activeFilingCount: records.length - excludedFilingCount,
    excludedFilingCount,
    filings: records,
    years: rawYears,
    financialYears,
    issues,
    directors,
    loans,
    capital,
    spanLabel,
    executiveSummary: execParts.join(' '),
    hasSuspectedUnitTypo,
    unitTypoYear,
    unitTypoDetail,
    isVeryLong: records.length >= 40,
  };
}

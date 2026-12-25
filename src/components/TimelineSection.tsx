import { ChevronDown, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatCurrency,
  formatDateShort,
  formatFyLabel,
  formatPercent,
  formatRawAmount,
} from '../lib/formatters';
import { DisplayUnit, NormalizedFiling, YearSummary } from '../lib/types';

interface TimelineSectionProps {
  years: YearSummary[];
  displayUnit: DisplayUnit;
  applySuggestedUnitFix: boolean;
  isVeryLong: boolean;
  focusedYear: string | null;
}

export function TimelineSection({
  years,
  displayUnit,
  applySuggestedUnitFix,
  isVeryLong,
  focusedYear,
}: TimelineSectionProps) {
  const [newestFirst, setNewestFirst] = useState(false);
  const [expandedYears, setExpandedYears] = useState<Set<string>>(() => {
    if (isVeryLong) {
      // Keep long datasets airy by default: expand first and most recent 2 years
      const initial = new Set<string>();
      if (years.length > 0) initial.add(years[years.length - 1].financialYear);
      if (years.length > 1) initial.add(years[years.length - 2].financialYear);
      return initial;
    }
    return new Set(years.map((y) => y.financialYear));
  });
  const [openRawUid, setOpenRawUid] = useState<string | null>(null);

  // Sync expansion when a brand new dataset loads
  useEffect(() => {
    if (isVeryLong) {
      const initial = new Set<string>();
      if (years.length > 0) initial.add(years[years.length - 1].financialYear);
      if (years.length > 1) initial.add(years[years.length - 2].financialYear);
      setExpandedYears(initial);
    } else {
      setExpandedYears(new Set(years.map((y) => y.financialYear)));
    }
    setOpenRawUid(null);
  }, [years, isVeryLong]);

  // Auto-expand when user jumps from chart/data check
  useEffect(() => {
    if (focusedYear) {
      setExpandedYears((prev) => {
        const next = new Set(prev);
        next.add(focusedYear);
        return next;
      });
    }
  }, [focusedYear]);

  const ordered = newestFirst ? [...years].reverse() : years;

  const toggleYear = (fy: string) => {
    setExpandedYears((prev) => {
      const next = new Set(prev);
      if (next.has(fy)) next.delete(fy);
      else next.add(fy);
      return next;
    });
  };

  const expandAll = () => setExpandedYears(new Set(years.map((y) => y.financialYear)));
  const collapseAll = () => setExpandedYears(new Set());

  const allExpanded = years.length > 0 && expandedYears.size === years.length;

  return (
    <section id="story" className="scroll-mt-20 border-b border-[#E2E8F0] py-12 sm:py-16">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Chronological narrative</p>
            <h2 className="editorial-title mt-1 text-2xl font-medium tracking-tight text-[#0F172A] sm:text-3xl">
              The story, year by year
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={allExpanded ? collapseAll : expandAll}
              className="whitespace-nowrap rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            >
              {allExpanded ? 'Collapse all' : 'Expand all'}
            </button>

            <div
              role="group"
              aria-label="Timeline order"
              className="inline-flex rounded-md border border-[#E2E8F0] bg-[#FFFFFF] p-0.5"
            >
              <button
                type="button"
                onClick={() => setNewestFirst(false)}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  !newestFirst ? 'bg-[#0F172A] text-white' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Oldest first
              </button>
              <button
                type="button"
                onClick={() => setNewestFirst(true)}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  newestFirst ? 'bg-[#0F172A] text-white' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Newest first
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0] bg-[#FFFFFF]">
          {ordered.map((yr) => {
            const isOpen = expandedYears.has(yr.financialYear);
            const rev = applySuggestedUnitFix ? yr.suggestedRevenueInr : yr.revenueInr;
            const prof = applySuggestedUnitFix ? yr.suggestedProfitInr : yr.profitInr;
            const margin = applySuggestedUnitFix ? yr.suggestedMarginPct : yr.marginPct;
            const isLoss = prof !== null && prof < 0;
            const isFocused = focusedYear === yr.financialYear;

            const activeCount = yr.filings.filter((f) => !f.isExcluded).length;
            const excludedCount = yr.filings.length - activeCount;

            return (
              <article
                key={yr.financialYear}
                id={`year-${yr.financialYear}`}
                className={`scroll-mt-20 transition-colors ${
                  isFocused
                    ? 'bg-[#EFF6FF]/40'
                    : yr.isMissingFinancials
                      ? 'bg-[#F8FAFC]/80'
                      : 'bg-[#FFFFFF]'
                }`}
              >
                {/* Year header row */}
                <button
                  type="button"
                  onClick={() => toggleYear(yr.financialYear)}
                  aria-expanded={isOpen}
                  className="flex w-full flex-col gap-3 px-4 py-5 text-left transition-colors hover:bg-[#F8FAFC] sm:px-6 md:grid md:grid-cols-12 md:items-start md:gap-6"
                >
                  {/* Column 1: FY label & filing count */}
                  <div className="flex items-center justify-between md:col-span-2 md:block">
                    <div className="flex items-center gap-2">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                      )}
                      <span className="font-mono text-sm font-medium tabular-nums text-[#0F172A]">
                        {formatFyLabel(yr.financialYear)}
                      </span>
                    </div>
                    <p className="font-sans text-xs text-[#64748B] md:mt-1 md:pl-6">
                      {yr.filings.length === 0
                        ? '0 filings'
                        : `${activeCount} filing${activeCount === 1 ? '' : 's'}${excludedCount > 0 ? ` · ${excludedCount} superseded/dup` : ''}`}
                    </p>
                  </div>

                  {/* Column 2: Editorial headline & narrative */}
                  <div className="md:col-span-7">
                    <h3 className="text-base font-semibold leading-snug text-[#0F172A]">
                      {yr.headline}
                    </h3>
                    <p className="mt-1.5 max-w-[66ch] text-sm leading-relaxed text-[#475569]">
                      {yr.narrative}
                    </p>
                    {yr.hasUnitTypo && !applySuggestedUnitFix && (
                      <p className="mt-2 text-xs font-medium text-[#B45309]">
                        Flagged: possible lakhs-vs-crores unit error in accounts filing {yr.activeAccounts?.id}.
                      </p>
                    )}
                    {yr.hasLoanConflict && (
                      <p className="mt-2 text-xs font-medium text-[#B91C1C]">
                        Flagged: loan repayment date falls before the loan’s registration date.
                      </p>
                    )}
                  </div>

                  {/* Column 3: Quick numbers */}
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 md:col-span-3 md:flex-col md:items-end md:gap-0.5 md:text-right">
                    {yr.isMissingFinancials ? (
                      <span className="text-xs font-medium text-[#64748B]">No accounts filed</span>
                    ) : (
                      <>
                        <div className="font-mono text-sm font-medium tabular-nums text-[#0F172A]">
                          {formatCurrency(rev, displayUnit)}
                          <span className="ml-1.5 font-sans text-xs font-normal text-[#64748B]">rev</span>
                        </div>
                        <div
                          className={`font-mono text-xs tabular-nums ${
                            isLoss ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {formatCurrency(prof, displayUnit)}{' '}
                          <span className="text-[#64748B]">({formatPercent(margin)})</span>
                        </div>
                      </>
                    )}
                  </div>
                </button>

                {/* Expanded filing rows */}
                {isOpen && (
                  <div className="border-t border-[#F1F5F9] px-4 pb-5 pt-2 sm:px-6 md:pl-[calc(16.666%+1.5rem)]">
                    {yr.filings.length === 0 ? (
                      <div className="rounded-md border border-dashed border-[#CBD5E1] bg-[#FFFFFF] px-4 py-3 text-xs text-[#64748B]">
                        No records appear for {formatFyLabel(yr.financialYear)} in this dataset. Verify whether accounts or annual returns were filed separately.
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#F1F5F9]">
                        {yr.filings.map((f) => {
                          const isRawOpen = openRawUid === f.uid;
                          return (
                            <li key={f.uid} className="py-3">
                              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B]">
                                    <span className="font-mono tabular-nums text-[#0F172A]">
                                      {formatDateShort(f.filedIso)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={`font-medium ${
                                        f.isExcluded ? 'text-[#64748B] line-through' : 'text-[#0F172A]'
                                      }`}
                                    >
                                      {f.form}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono">{f.id}</span>
                                    {f.isDuplicate && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-medium text-[#B45309]">Duplicate ignored</span>
                                      </>
                                    )}
                                    {f.isSuperseded && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-medium text-[#B45309]">Superseded</span>
                                      </>
                                    )}
                                    {f.isRevised && !f.isSuperseded && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-medium text-[#1D4ED8]">Revised filing</span>
                                      </>
                                    )}
                                    {f.dateFormatFixed && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-[#475569]">Date standardized from “{f.rawFiled}”</span>
                                      </>
                                    )}
                                    {f.loanConflict && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-medium text-[#B91C1C]">Date conflict</span>
                                      </>
                                    )}
                                    {f.suspectedUnitTypo && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-medium text-[#B45309]">Suspected unit typo</span>
                                      </>
                                    )}
                                  </div>

                                  <p
                                    className={`mt-1 text-sm leading-relaxed ${
                                      f.isExcluded ? 'text-[#64748B]' : 'text-[#334155]'
                                    }`}
                                  >
                                    {describeFiling(f, displayUnit)}
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setOpenRawUid(isRawOpen ? null : f.uid)}
                                  className="shrink-0 self-start whitespace-nowrap text-xs font-medium text-[#1D4ED8] hover:underline hover:underline-offset-2"
                                >
                                  {isRawOpen ? 'Hide JSON' : 'Raw JSON'}
                                </button>
                              </div>

                              {isRawOpen && (
                                <pre className="mt-2.5 overflow-x-auto rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs leading-relaxed text-[#1E293B]">
                                  {JSON.stringify(f.raw, null, 2)}
                                </pre>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function describeFiling(f: NormalizedFiling, displayUnit: DisplayUnit): string {
  if (f.category === 'Incorporation') {
    const parts: string[] = ['Company incorporated'];
    if (f.directors?.length) parts.push(`with founding directors ${f.directors.join(' and ')}`);
    if (f.capitalInr !== null && f.capitalInr !== undefined) {
      parts.push(`and ${formatCurrency(f.capitalInr, displayUnit)} authorized/initial capital`);
    }
    return `${parts.join(' ')}.`;
  }
  if (f.category === 'Accounts') {
    const base = `Revenue ${formatCurrency(f.revenueInr, displayUnit)} and ${
      f.profitInr !== null && f.profitInr !== undefined && f.profitInr < 0 ? 'net loss' : 'net profit'
    } ${formatCurrency(f.profitInr !== null && f.profitInr !== undefined ? Math.abs(f.profitInr) : null, displayUnit)} (filed as ${formatRawAmount(f.rawRevenue, f.rawUnit)} revenue).`;
    if (f.isDuplicate) return `${base} Ignored because an identical filing already exists under ${f.id}.`;
    if (f.isSuperseded) return `${base} Replaced by a later revised filing for the same year.`;
    if (f.revisionDiff && f.revisionDiff.revenueDeltaInr !== null) {
      return `${base} Updated ${f.revisionDiff.previousId} by ${formatCurrency(f.revisionDiff.revenueDeltaInr, displayUnit, { showSign: true })} revenue and ${formatCurrency(f.revisionDiff.profitDeltaInr, displayUnit, { showSign: true })} profit.`;
    }
    return base;
  }
  if (f.category === 'Annual return') {
    return f.shareholders !== null && f.shareholders !== undefined
      ? `Annual return filed confirming ${f.shareholders} shareholder${f.shareholders === 1 ? '' : 's'}.`
      : 'Annual return filed.';
  }
  if (f.category === 'Share allotment') {
    return `Allotted ${(f.shares ?? 0).toLocaleString('en-IN')} shares, raising ${formatCurrency(f.raisedInr, displayUnit)}${
      f.impliedSharePriceInr ? ` (₹${Math.round(f.impliedSharePriceInr).toLocaleString('en-IN')} per share)` : ''
    }.`;
  }
  if (f.category === 'Loan') {
    const isRepaid = f.form.toLowerCase().includes('repaid');
    if (isRepaid) {
      return f.loanConflict
        ? `${f.lender ?? 'Lender'} loan of ${formatCurrency(f.amountInr, displayUnit)} marked repaid on ${formatDateShort(f.filedIso)}, which is earlier than its registration date.`
        : `Repaid ${formatCurrency(f.amountInr, displayUnit)} loan from ${f.lender ?? 'lender'}.`;
    }
    return `Registered a ${formatCurrency(f.amountInr, displayUnit)} charge with ${f.lender ?? 'lender'}.`;
  }
  if (f.category === 'Director') {
    const isLeave = f.form.toLowerCase().includes('left') || f.form.toLowerCase().includes('resign');
    return `${f.directorName ?? 'Director'} ${isLeave ? 'resigned from' : 'joined'} the board.`;
  }
  return f.note ? f.note : `${f.form} submitted.`;
}

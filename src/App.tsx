/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Download, FolderOpen } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataChecksSection } from './components/DataChecksSection';
import { DataInputDrawer } from './components/DataInputDrawer';
import { EmptyOrErrorState } from './components/EmptyOrErrorState';
import { FilingsTable, FilterKey } from './components/FilingsTable';
import { FinancialChart } from './components/FinancialChart';
import { Header } from './components/Header';
import { TimelineSection } from './components/TimelineSection';
import { TARANGINI_SAMPLE } from './data/sampleData';
import { analyzeJsonInput } from './lib/analyzeCompany';
import {
  downloadJsonFile,
  formatCurrency,
  formatFyLabel,
  formatPercent,
  slugifyCompanyName,
} from './lib/formatters';
import { DisplayUnit } from './lib/types';

const INITIAL_JSON = JSON.stringify(TARANGINI_SAMPLE, null, 2);

export default function App() {
  const [rawJsonText, setRawJsonText] = useState<string>(INITIAL_JSON);
  const [isMalformedPreset, setIsMalformedPreset] = useState(false);
  const [displayUnit, setDisplayUnit] = useState<DisplayUnit>('lakhs');
  const [applySuggestedUnitFix, setApplySuggestedUnitFix] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusedYear, setFocusedYear] = useState<string | null>(null);
  const [registerFilter, setRegisterFilter] = useState<FilterKey | null>(null);

  const analysis = useMemo(() => analyzeJsonInput(rawJsonText), [rawJsonText]);

  // Reset unit-typo toggle whenever a fresh dataset is loaded
  useEffect(() => {
    setApplySuggestedUnitFix(false);
    setFocusedYear(null);
  }, [rawJsonText]);

  // Keep page title synced with active company
  useEffect(() => {
    document.title = analysis.ok
      ? `FileSure — ${analysis.companyName}`
      : 'FileSure — A Company’s Story';
  }, [analysis]);

  const handleApplyJson = useCallback(
    (nextText: string, options?: { isMalformedPreset?: boolean }) => {
      setIsMalformedPreset(Boolean(options?.isMalformedPreset));
      setRawJsonText(nextText);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleResetSample = useCallback(() => {
    setIsMalformedPreset(false);
    setRawJsonText(INITIAL_JSON);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDownloadRaw = useCallback(() => {
    if (!analysis.ok) return;
    const slug = slugifyCompanyName(analysis.companyName);
    downloadJsonFile(`${slug}-filings.json`, analysis.rawPayload);
  }, [analysis]);

  const handleDownloadCleaned = useCallback(() => {
    if (!analysis.ok) return;
    const slug = slugifyCompanyName(analysis.companyName);
    downloadJsonFile(`${slug}-cleaned-report.json`, {
      company: analysis.companyName,
      note: analysis.sourceNote,
      summary: {
        span: analysis.spanLabel,
        raw_filing_count: analysis.rawFilingCount,
        active_filing_count: analysis.activeFilingCount,
        excluded_filing_count: analysis.excludedFilingCount,
        data_checks_flagged: analysis.issues.length,
      },
      data_checks: analysis.issues.map((i) => ({
        severity: i.severity,
        code: i.code,
        title: i.title,
        found: i.found,
        how_handled: i.howHandled,
        filing_ids: i.filingIds,
        financial_year: i.financialYear ?? null,
      })),
      annual_financials_inr: analysis.years.map((y) => ({
        financial_year: y.financialYear,
        status: y.isMissingFinancials ? 'missing' : 'reported',
        revenue_inr: y.revenueInr,
        profit_inr: y.profitInr,
        suspected_unit_typo: y.hasUnitTypo,
        suggested_revenue_inr_if_crores: y.hasUnitTypo ? y.suggestedRevenueInr : null,
        suggested_profit_inr_if_crores: y.hasUnitTypo ? y.suggestedProfitInr : null,
        margin_pct: y.marginPct !== null ? Number(y.marginPct.toFixed(2)) : null,
        shareholders: y.shareholders,
      })),
      normalized_filings: analysis.filings.map((f) => ({
        id: f.id,
        form: f.form,
        filed_iso: f.filedIso,
        raw_filed: f.rawFiled,
        date_format_fixed: f.dateFormatFixed,
        financial_year: f.financialYear,
        effective_year: f.effectiveYear,
        excluded: f.isExcluded,
        exclude_reason: f.excludeReason ?? null,
        revenue_inr: f.revenueInr ?? null,
        profit_inr: f.profitInr ?? null,
        raw_unit: f.rawUnit ?? null,
      })),
    });
  }, [analysis]);

  const handleJumpToYear = useCallback((fy: string) => {
    setFocusedYear(fy);
    requestAnimationFrame(() => {
      const el = document.getElementById(`year-${fy}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, []);

  const handleFilterFlagged = useCallback(() => {
    setRegisterFilter('flagged');
    requestAnimationFrame(() => {
      const el = document.getElementById('filings');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, []);

  const latestFin = analysis.ok
    ? analysis.financialYears[analysis.financialYears.length - 1] ?? null
    : null;
  const activeDirectorCount = analysis.ok
    ? analysis.directors.filter((d) => d.status === 'Active').length
    : 0;
  const actionIssuesCount = analysis.ok
    ? analysis.issues.filter((i) => i.severity === 'action').length
    : 0;

  return (
    <div id="top" className="min-h-screen bg-[#F8F9FA] text-[#0F172A]">
      <Header hasData={analysis.ok} onDownloadJson={handleDownloadRaw} />

      {!analysis.ok ? (
        <EmptyOrErrorState
          failure={analysis}
          isTestSample={isMalformedPreset}
          onResetSample={handleResetSample}
          onOpenDrawer={() => setDrawerOpen(true)}
        />
      ) : (
        <main>
          {/* Editorial Hero & Key Snapshot */}
          <section className="border-b border-[#E2E8F0] bg-[#FFFFFF]">
            <div className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
              <p className="text-xs font-medium text-[#64748B]">
                Corporate filing story · {analysis.spanLabel} ·{' '}
                {analysis.activeFilingCount} active filings
                {analysis.excludedFilingCount > 0
                  ? ` (${analysis.excludedFilingCount} duplicate or superseded)`
                  : ''}
              </p>

              <h1 className="editorial-title text-balance mt-3 max-w-4xl text-[clamp(1.9rem,4vw,3.15rem)] font-medium leading-[1.12] tracking-tight text-[#0F172A]">
                {analysis.companyName}
              </h1>

              <p className="mt-4 max-w-[68ch] text-base leading-relaxed text-[#334155] sm:text-[17px]">
                {analysis.executiveSummary}
              </p>

              {/* Workspace controls (unit switcher + load/test JSON) */}
              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#F1F5F9] pt-5">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    Load or test JSON
                  </button>

                  {analysis.sourceNote && (
                    <span className="text-xs text-[#64748B]">{analysis.sourceNote}</span>
                  )}
                </div>

                {/* Display unit toggle */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#64748B]">Show amounts in</span>
                  <div
                    role="group"
                    aria-label="Currency display unit"
                    className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5"
                  >
                    {(['lakhs', 'crores', 'inr'] as DisplayUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setDisplayUnit(u)}
                        className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                          displayUnit === u
                            ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        {u === 'lakhs' ? 'Lakhs' : u === 'crores' ? 'Crores' : 'Rupees'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4-Column Snapshot Row */}
              <div className="mt-8 grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/50 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
                <div className="p-5 sm:border-b sm:border-[#E2E8F0] lg:border-b-0">
                  <p className="text-xs font-medium text-[#64748B]">
                    Latest revenue {latestFin ? `(${formatFyLabel(latestFin.financialYear)})` : ''}
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums tracking-tight text-[#0F172A]">
                    {latestFin ? formatCurrency(latestFin.revenueInr, displayUnit, { compact: true }) : '—'}
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    {latestFin
                      ? (() => {
                          const yoy = applySuggestedUnitFix
                            ? latestFin.suggestedYoyRevenuePct
                            : latestFin.yoyRevenuePct;
                          if (yoy === null) return 'First reported year';
                          if (latestFin.financialYear === '2024-25' && analysis.hasSuspectedUnitTypo && !applySuggestedUnitFix) {
                            return 'Prior year has suspected unit typo';
                          }
                          return `${formatPercent(yoy, true)} vs prior year`;
                        })()
                      : 'No accounts filed'}
                  </p>
                </div>

                <div className="p-5 sm:border-b sm:border-l sm:border-[#E2E8F0] lg:border-b-0 lg:border-l-0">
                  <p className="text-xs font-medium text-[#64748B]">Latest net profit</p>
                  <p
                    className={`mt-1.5 font-mono text-2xl font-medium tabular-nums tracking-tight ${
                      latestFin && latestFin.profitInr !== null && latestFin.profitInr < 0
                        ? 'text-[#B91C1C]'
                        : 'text-[#15803D]'
                    }`}
                  >
                    {latestFin ? formatCurrency(latestFin.profitInr, displayUnit, { compact: true }) : '—'}
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    {latestFin && latestFin.marginPct !== null
                      ? `${formatPercent(latestFin.marginPct)} net margin`
                      : 'Margin unavailable'}
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs font-medium text-[#64748B]">Equity capital on record</p>
                  <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums tracking-tight text-[#0F172A]">
                    {formatCurrency(analysis.capital.totalCommittedInr, displayUnit, { compact: true })}
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    {analysis.capital.totalRaisedInr > 0
                      ? `${formatCurrency(analysis.capital.incorporationCapitalInr, displayUnit, { compact: true })} initial + ${formatCurrency(analysis.capital.totalRaisedInr, displayUnit, { compact: true })} raised`
                      : 'Initial capital recorded'}
                  </p>
                </div>

                <div className="p-5 sm:border-l sm:border-[#E2E8F0] lg:border-l-0">
                  <p className="text-xs font-medium text-[#64748B]">Board &amp; data checks</p>
                  <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums tracking-tight text-[#0F172A]">
                    {activeDirectorCount} active
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    <a href="#data-checks" className="font-medium text-[#1D4ED8] hover:underline hover:underline-offset-2">
                      {analysis.issues.length} check{analysis.issues.length === 1 ? '' : 's'} flagged
                      {actionIssuesCount > 0 ? ` (${actionIssuesCount} to verify)` : ''}
                    </a>
                  </p>
                </div>
              </div>

              {/* Mobile-only section jump links */}
              <nav
                aria-label="Jump to section"
                className="mt-6 flex items-center gap-5 overflow-x-auto border-t border-[#F1F5F9] pt-4 text-xs font-medium text-[#475569] md:hidden"
              >
                <a href="#financials" className="shrink-0 whitespace-nowrap hover:text-[#0F172A]">
                  Financials
                </a>
                <a href="#story" className="shrink-0 whitespace-nowrap hover:text-[#0F172A]">
                  Year by year
                </a>
                <a href="#data-checks" className="shrink-0 whitespace-nowrap hover:text-[#0F172A]">
                  Data checks
                </a>
                <a href="#filings" className="shrink-0 whitespace-nowrap hover:text-[#0F172A]">
                  Filings
                </a>
              </nav>
            </div>
          </section>

          {/* Revenue & Profit Chart + Financial Table */}
          <FinancialChart
            years={analysis.years}
            displayUnit={displayUnit}
            hasSuspectedUnitTypo={analysis.hasSuspectedUnitTypo}
            unitTypoYear={analysis.unitTypoYear}
            applySuggestedUnitFix={applySuggestedUnitFix}
            onToggleUnitFix={setApplySuggestedUnitFix}
            onJumpToYear={handleJumpToYear}
          />

          {/* Year-by-year narrative timeline */}
          <TimelineSection
            years={analysis.years}
            displayUnit={displayUnit}
            applySuggestedUnitFix={applySuggestedUnitFix}
            isVeryLong={analysis.isVeryLong}
            focusedYear={focusedYear}
          />

          {/* Data quality findings + Board / Loans / Capital snapshot */}
          <DataChecksSection
            issues={analysis.issues}
            directors={analysis.directors}
            loans={analysis.loans}
            capital={analysis.capital}
            displayUnit={displayUnit}
            onJumpToYear={handleJumpToYear}
            onFilterFlagged={handleFilterFlagged}
          />

          {/* Full searchable, filterable, paginated filing register */}
          <FilingsTable
            filings={analysis.filings}
            displayUnit={displayUnit}
            externalFilter={registerFilter}
            onClearExternalFilter={() => setRegisterFilter(null)}
          />
        </main>
      )}

      {/* Quiet minimal footer */}
      <footer className="border-t border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-4 px-4 py-8 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <span className="editorial-title text-sm font-medium text-[#0F172A]">FileSure</span>
            <span className="mx-2 text-[#CBD5E1]" aria-hidden="true">·</span>
            <span>
              {analysis.ok && analysis.sourceNote
                ? analysis.sourceNote
                : 'Corporate filing narrative reader'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="hover:text-[#0F172A] hover:underline hover:underline-offset-2"
            >
              Load or test JSON
            </button>
            {analysis.ok && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadRaw}
                  className="inline-flex items-center gap-1.5 hover:text-[#0F172A] hover:underline hover:underline-offset-2"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Original JSON
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCleaned}
                  className="inline-flex items-center gap-1.5 hover:text-[#0F172A] hover:underline hover:underline-offset-2"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Cleaned report
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      <DataInputDrawer
        isOpen={drawerOpen}
        currentJsonText={rawJsonText}
        onClose={() => setDrawerOpen(false)}
        onApplyJson={handleApplyJson}
        onDownloadRaw={handleDownloadRaw}
        onDownloadCleaned={handleDownloadCleaned}
        hasValidData={analysis.ok}
      />
    </div>
  );
}

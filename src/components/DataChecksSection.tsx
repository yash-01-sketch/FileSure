import { ArrowUpRight } from 'lucide-react';
import { formatCurrency, formatDateShort, formatFyLabel } from '../lib/formatters';
import {
  AnomalySeverity,
  CapitalSummary,
  DataIssue,
  DirectorRecord,
  DisplayUnit,
  LoanRecord,
} from '../lib/types';

interface DataChecksSectionProps {
  issues: DataIssue[];
  directors: DirectorRecord[];
  loans: LoanRecord[];
  capital: CapitalSummary;
  displayUnit: DisplayUnit;
  onJumpToYear: (fy: string) => void;
  onFilterFlagged: () => void;
}

const SEVERITY_LABEL: Record<AnomalySeverity, { text: string; className: string }> = {
  action: { text: 'Needs review', className: 'text-[#B91C1C]' },
  missing: { text: 'Missing record', className: 'text-[#B45309]' },
  normalized: { text: 'Handled automatically', className: 'text-[#1D4ED8]' },
};

export function DataChecksSection({
  issues,
  directors,
  loans,
  capital,
  displayUnit,
  onJumpToYear,
  onFilterFlagged,
}: DataChecksSectionProps) {
  const actionCount = issues.filter((i) => i.severity === 'action').length;
  const missingCount = issues.filter((i) => i.severity === 'missing').length;
  const normalizedCount = issues.filter((i) => i.severity === 'normalized').length;

  return (
    <section id="data-checks" className="scroll-mt-20 border-b border-[#E2E8F0] py-12 sm:py-16">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Data integrity audit</p>
            <h2 className="editorial-title mt-1 text-2xl font-medium tracking-tight text-[#0F172A] sm:text-3xl">
              Problems found in the filings &amp; how we handled them
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
            <span>
              <strong className="font-mono tabular-nums text-[#B91C1C]">{actionCount}</strong> needs review
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-[#B45309]">{missingCount}</strong> missing
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-[#1D4ED8]">{normalizedCount}</strong> handled
            </span>
          </div>
        </div>

        {/* Clean issues ledger */}
        {issues.length === 0 ? (
          <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-sm text-[#475569]">
            No anomalies, duplicates, unit mismatches, or missing years were detected in this dataset.
          </div>
        ) : (
          <div className="mt-6 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]">
            {issues.map((issue) => {
              const sev = SEVERITY_LABEL[issue.severity];
              return (
                <div
                  key={issue.id}
                  className="grid grid-cols-1 gap-4 p-5 sm:p-6 lg:grid-cols-12 lg:gap-6"
                >
                  {/* Column 1: Status + title */}
                  <div className="lg:col-span-4">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className={`font-semibold ${sev.className}`}>{sev.text}</span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                      <span className="text-[#64748B]">{issue.code}</span>
                      {issue.filingIds.length > 0 && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                          <span className="font-mono text-[#475569]">
                            {issue.filingIds.slice(0, 3).join(', ')}
                            {issue.filingIds.length > 3 ? ` +${issue.filingIds.length - 3}` : ''}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold leading-snug text-[#0F172A]">
                      {issue.title}
                    </h3>
                    <div className="mt-2.5 flex flex-wrap items-center gap-4">
                      {issue.financialYear && (
                        <button
                          type="button"
                          onClick={() => onJumpToYear(issue.financialYear!)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline hover:underline-offset-2"
                        >
                          Jump to {formatFyLabel(issue.financialYear)}
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {issue.filingIds.length > 0 && (
                        <button
                          type="button"
                          onClick={onFilterFlagged}
                          className="text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:underline hover:underline-offset-2"
                        >
                          View in register
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Column 2: What we found + Why it matters */}
                  <div className="space-y-2.5 text-sm leading-relaxed text-[#334155] lg:col-span-4">
                    <div>
                      <span className="block text-xs font-medium text-[#64748B]">What we found</span>
                      <p className="mt-0.5">{issue.found}</p>
                    </div>
                    <div>
                      <span className="block text-xs font-medium text-[#64748B]">Why it matters</span>
                      <p className="mt-0.5 text-[#475569]">{issue.whyItMatters}</p>
                    </div>
                  </div>

                  {/* Column 3: How handled */}
                  <div className="text-sm leading-relaxed text-[#0F172A] lg:col-span-4">
                    <span className="block text-xs font-medium text-[#64748B]">How this page handles it</span>
                    <p className="mt-0.5">{issue.howHandled}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Governance, Capital & Loans Snapshot */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Directors */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6">
            <h3 className="text-sm font-semibold text-[#0F172A]">Board of directors</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Reconstructed from incorporation and director filings
            </p>
            {directors.length === 0 ? (
              <p className="mt-4 text-sm text-[#64748B]">No director records found.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#F1F5F9]">
                {directors.map((d) => (
                  <li key={d.name} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-[#0F172A]">{d.name}</p>
                      <p className="text-xs text-[#64748B]">
                        {d.role}
                        {d.joinedDate ? ` · Since ${formatDateShort(d.joinedDate)}` : ''}
                        {d.leftDate ? ` · Left ${formatDateShort(d.leftDate)}` : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-medium ${
                        d.status === 'Active' ? 'text-[#15803D]' : 'text-[#64748B]'
                      }`}
                    >
                      {d.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Loans / Charges */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6">
            <h3 className="text-sm font-semibold text-[#0F172A]">Loans &amp; charges</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Registered borrowing paired with repayment filings
            </p>
            {loans.length === 0 ? (
              <p className="mt-4 text-sm text-[#64748B]">No loan or charge filings recorded.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#F1F5F9]">
                {loans.map((l, idx) => (
                  <li key={`${l.lender}-${idx}`} className="py-2.5 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium text-[#0F172A]">{l.lender}</span>
                      <span className="font-mono text-xs tabular-nums text-[#0F172A]">
                        {formatCurrency(l.amountInr, displayUnit)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Registered: {formatDateShort(l.registeredDate)}
                      {l.registeredId ? ` (${l.registeredId})` : ''}
                    </p>
                    {l.repaidDate && (
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Repaid: {formatDateShort(l.repaidDate)}
                        {l.repaidId ? ` (${l.repaidId})` : ''}
                      </p>
                    )}
                    <p
                      className={`mt-1 text-xs font-medium ${
                        l.status === 'Date conflict'
                          ? 'text-[#B91C1C]'
                          : l.status === 'Repaid'
                            ? 'text-[#15803D]'
                            : 'text-[#1D4ED8]'
                      }`}
                    >
                      {l.status === 'Date conflict'
                        ? 'Date conflict — verify original satisfaction filing'
                        : l.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Capital & Shareholding */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6">
            <h3 className="text-sm font-semibold text-[#0F172A]">Capital &amp; shareholding</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              From incorporation, allotments, and annual returns
            </p>
            <dl className="mt-4 divide-y divide-[#F1F5F9] text-sm">
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#475569]">Initial capital</dt>
                <dd className="font-mono tabular-nums text-[#0F172A]">
                  {formatCurrency(capital.incorporationCapitalInr, displayUnit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#475569]">Allotted equity raised</dt>
                <dd className="font-mono tabular-nums text-[#0F172A]">
                  {formatCurrency(capital.totalRaisedInr, displayUnit)}
                </dd>
              </div>
              {capital.totalAllottedShares > 0 && (
                <div className="flex items-baseline justify-between gap-3 py-2.5">
                  <dt className="text-[#475569]">Shares allotted</dt>
                  <dd className="font-mono tabular-nums text-[#0F172A]">
                    {capital.totalAllottedShares.toLocaleString('en-IN')}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#475569]">Shareholders</dt>
                <dd className="text-right font-mono tabular-nums text-[#0F172A]">
                  {capital.latestShareholders !== null
                    ? `${capital.latestShareholders}${
                        capital.initialShareholders !== null &&
                        capital.initialShareholders !== capital.latestShareholders
                          ? ` (up from ${capital.initialShareholders})`
                          : ''
                      }`
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

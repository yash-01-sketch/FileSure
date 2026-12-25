import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  formatCurrency,
  formatDateShort,
  formatFyLabel,
  formatRawAmount,
} from '../lib/formatters';
import { DisplayUnit, FilingCategory, NormalizedFiling } from '../lib/types';

interface FilingsTableProps {
  filings: NormalizedFiling[];
  displayUnit: DisplayUnit;
  externalFilter: FilterKey | null;
  onClearExternalFilter: () => void;
}

export type FilterKey =
  | 'all'
  | 'accounts'
  | 'returns'
  | 'capital-loans'
  | 'directors'
  | 'flagged'
  | 'excluded';

const PAGE_SIZE = 25;

const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'accounts', label: 'Accounts' },
  { key: 'returns', label: 'Annual returns' },
  { key: 'capital-loans', label: 'Capital & loans' },
  { key: 'directors', label: 'Directors' },
  { key: 'flagged', label: 'Flagged' },
  { key: 'excluded', label: 'Duplicates & revised' },
];

export function FilingsTable({
  filings,
  displayUnit,
  externalFilter,
  onClearExternalFilter,
}: FilingsTableProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [expandedUid, setExpandedUid] = useState<string | null>(null);

  useEffect(() => {
    if (externalFilter) {
      setFilter(externalFilter);
      setPage(1);
      onClearExternalFilter();
    }
  }, [externalFilter, onClearExternalFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = filings.filter((f) => {
      if (filter === 'accounts' && f.category !== 'Accounts') return false;
      if (filter === 'returns' && f.category !== 'Annual return') return false;
      if (
        filter === 'capital-loans' &&
        f.category !== 'Share allotment' &&
        f.category !== 'Loan' &&
        f.category !== 'Incorporation'
      ) {
        return false;
      }
      if (filter === 'directors' && f.category !== 'Director') return false;
      if (filter === 'flagged' && f.issueIds.length === 0 && !f.suspectedUnitTypo && !f.loanConflict) {
        return false;
      }
      if (filter === 'excluded' && !f.isExcluded) return false;

      if (!q) return true;
      const haystack = [
        f.id,
        f.form,
        f.financialYear ?? '',
        f.effectiveYear,
        f.filedIso ?? '',
        f.rawFiled ?? '',
        f.lender ?? '',
        f.directorName ?? '',
        ...(f.directors ?? []),
        f.note ?? '',
        f.excludeReason ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    list.sort((a, b) => {
      const cmp = (a.filedIso ?? '9999-99-99').localeCompare(b.filedIso ?? '9999-99-99');
      const finalCmp = cmp !== 0 ? cmp : a.sourceIndex - b.sourceIndex;
      return sortAsc ? finalCmp : -finalCmp;
    });

    return list;
  }, [filings, filter, search, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [filter, search]);

  return (
    <section id="filings" className="scroll-mt-20 py-12 sm:py-16">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Full record</p>
            <h2 className="editorial-title mt-1 text-2xl font-medium tracking-tight text-[#0F172A] sm:text-3xl">
              Filing register
            </h2>
          </div>

          {/* Search box */}
          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, form, director, lender…"
              aria-label="Search filings"
              className="min-h-[40px] w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>
        </div>

        {/* Filter bar */}
        <div className="mt-5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter filings">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setFilter(opt.key)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === opt.key
                  ? 'bg-[#0F172A] text-white'
                  : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Count line */}
        <p className="mt-3 text-xs text-[#64748B]">
          Showing{' '}
          <span className="font-mono tabular-nums text-[#0F172A]">{filtered.length}</span> of{' '}
          <span className="font-mono tabular-nums text-[#0F172A]">{filings.length}</span> raw rows
          {totalPages > 1 ? ` · Page ${safePage} of ${totalPages}` : ''}
        </p>

        {/* Responsive table */}
        <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setSortAsc((v) => !v)}
                    className="inline-flex items-center gap-1 hover:text-[#0F172A]"
                  >
                    Filed date
                    {sortAsc ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th className="px-4 py-3">Form</th>
                <th className="px-4 py-3">FY</th>
                <th className="px-4 py-3">Key figure</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#64748B]">
                    No filings match your search or filter.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('all');
                        setSearch('');
                      }}
                      className="font-medium text-[#1D4ED8] hover:underline"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              ) : (
                pageItems.map((f) => {
                  const isOpen = expandedUid === f.uid;
                  return (
                    <FilingRow
                      key={f.uid}
                      filing={f}
                      displayUnit={displayUnit}
                      isOpen={isOpen}
                      onToggle={() => setExpandedUid(isOpen ? null : f.uid)}
                    />
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination for very long datasets */}
        {totalPages > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569]">
            <span>
              Rows {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[34px] rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1 font-medium hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[34px] rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1 font-medium hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function FilingRow({
  filing: f,
  displayUnit,
  isOpen,
  onToggle,
}: {
  filing: NormalizedFiling;
  displayUnit: DisplayUnit;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const statusInfo = getRowStatus(f);
  const summary = getKeyFigure(f, displayUnit);

  return (
    <>
      <tr
        onClick={onToggle}
        className={`cursor-pointer transition-colors hover:bg-[#F8FAFC] ${
          f.isExcluded ? 'bg-[#F8FAFC]/50 text-[#64748B]' : ''
        }`}
      >
        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#0F172A]">{f.id}</td>
        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#334155]">
          {formatDateShort(f.filedIso)}
          {f.dateFormatFixed && (
            <span className="ml-1.5 font-sans text-[11px] text-[#64748B]">(was {f.rawFiled})</span>
          )}
        </td>
        <td className="whitespace-nowrap px-4 py-3 font-medium text-[#0F172A]">
          <span className={f.isExcluded ? 'line-through text-[#64748B]' : ''}>{f.form}</span>
        </td>
        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#475569]">
          {f.financialYear ? formatFyLabel(f.financialYear) : '—'}
        </td>
        <td className="max-w-[260px] truncate px-4 py-3 font-mono text-xs text-[#334155]">
          {summary}
        </td>
        <td className={`whitespace-nowrap px-4 py-3 text-xs font-medium ${statusInfo.className}`}>
          {statusInfo.text}
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-right">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            className="text-xs font-medium text-[#1D4ED8] hover:underline hover:underline-offset-2"
          >
            {isOpen ? 'Close' : 'Inspect'}
          </button>
        </td>
      </tr>
      {isOpen && (
        <tr className="bg-[#F8FAFC]">
          <td colSpan={7} className="px-4 py-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#64748B]">Normalized record</p>
                <dl className="mt-2 divide-y divide-[#E2E8F0] rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-xs">
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[#64748B]">Filing ID</dt>
                    <dd className="font-mono text-[#0F172A]">{f.id}</dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[#64748B]">Normalized ISO date</dt>
                    <dd className="font-mono text-[#0F172A]">{f.filedIso ?? 'Invalid / missing'}</dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[#64748B]">Assigned timeline year</dt>
                    <dd className="font-mono text-[#0F172A]">{formatFyLabel(f.effectiveYear)}</dd>
                  </div>
                  {f.category === 'Accounts' && (
                    <div className="flex justify-between gap-2 py-2">
                      <dt className="text-[#64748B]">Original reported</dt>
                      <dd className="font-mono text-[#0F172A]">
                        {formatRawAmount(f.rawRevenue, f.rawUnit)} / {formatRawAmount(f.rawProfit, f.rawUnit)}
                      </dd>
                    </div>
                  )}
                  {f.excludeReason && (
                    <div className="flex justify-between gap-2 py-2">
                      <dt className="text-[#64748B]">Excluded reason</dt>
                      <dd className="text-right text-[#B45309]">{f.excludeReason}</dd>
                    </div>
                  )}
                </dl>
              </div>

              <div>
                <p className="text-xs font-medium text-[#64748B]">Original raw JSON</p>
                <pre className="mt-2 overflow-x-auto rounded-md border border-[#E2E8F0] bg-[#FFFFFF] p-3 font-mono text-xs leading-relaxed text-[#1E293B]">
                  {JSON.stringify(f.raw, null, 2)}
                </pre>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function getRowStatus(f: NormalizedFiling): { text: string; className: string } {
  if (f.isMalformed) return { text: 'Invalid field', className: 'text-[#B91C1C]' };
  if (f.loanConflict) return { text: 'Date conflict', className: 'text-[#B91C1C]' };
  if (f.suspectedUnitTypo) return { text: 'Suspected typo', className: 'text-[#B45309]' };
  if (f.isDuplicate) return { text: 'Duplicate', className: 'text-[#B45309]' };
  if (f.isSuperseded) return { text: 'Superseded', className: 'text-[#B45309]' };
  if (f.isRevised) return { text: 'Revised', className: 'text-[#1D4ED8]' };
  if (f.isLateFiling) return { text: 'Late filing', className: 'text-[#B45309]' };
  if (f.dateFormatFixed) return { text: 'Date fixed', className: 'text-[#1D4ED8]' };
  return { text: 'Included', className: 'text-[#15803D]' };
}

function getKeyFigure(f: NormalizedFiling, displayUnit: DisplayUnit): string {
  const cat: FilingCategory = f.category;
  if (cat === 'Accounts') {
    return `${formatCurrency(f.revenueInr, displayUnit)} rev · ${formatCurrency(f.profitInr, displayUnit)} P/L`;
  }
  if (cat === 'Incorporation') {
    return `${formatCurrency(f.capitalInr, displayUnit)} capital`;
  }
  if (cat === 'Annual return') {
    return f.shareholders !== null && f.shareholders !== undefined
      ? `${f.shareholders} shareholders`
      : '—';
  }
  if (cat === 'Share allotment') {
    return `${(f.shares ?? 0).toLocaleString('en-IN')} shares · ${formatCurrency(f.raisedInr, displayUnit)}`;
  }
  if (cat === 'Loan') {
    return `${f.lender ?? 'Lender'} · ${formatCurrency(f.amountInr, displayUnit)}`;
  }
  if (cat === 'Director') {
    return f.directorName ?? '—';
  }
  return f.note ?? '—';
}

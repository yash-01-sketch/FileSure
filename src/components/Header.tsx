import { Download } from 'lucide-react';

interface HeaderProps {
  hasData: boolean;
  onDownloadJson: () => void;
}

export function Header({ hasData, onDownloadJson }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#top"
          className="editorial-title shrink-0 whitespace-nowrap text-xl font-semibold tracking-tight text-[#0F172A] transition-colors hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
        >
          FileSure
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        {hasData && (
          <nav
            aria-label="Report sections"
            className="hidden items-center gap-7 text-sm font-medium text-[#475569] md:flex"
          >
            <a
              href="#financials"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#0F172A] hover:underline hover:underline-offset-4"
            >
              Financials
            </a>
            <a
              href="#story"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#0F172A] hover:underline hover:underline-offset-4"
            >
              Year by year
            </a>
            <a
              href="#data-checks"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#0F172A] hover:underline hover:underline-offset-4"
            >
              Data checks
            </a>
            <a
              href="#filings"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#0F172A] hover:underline hover:underline-offset-4"
            >
              Filings
            </a>
          </nav>
        )}

        {/* Zone 3: Single primary action */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onDownloadJson}
            disabled={!hasData}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 sm:px-4"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Download JSON</span>
          </button>
        </div>
      </div>
    </header>
  );
}

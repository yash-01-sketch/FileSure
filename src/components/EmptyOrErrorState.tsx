import { AlertCircle, FileJson, RotateCcw, Upload } from 'lucide-react';
import { AnalysisFailure } from '../lib/types';

interface EmptyOrErrorStateProps {
  failure: AnalysisFailure;
  isTestSample?: boolean;
  onResetSample: () => void;
  onOpenDrawer: () => void;
}

export function EmptyOrErrorState({
  failure,
  isTestSample = false,
  onResetSample,
  onOpenDrawer,
}: EmptyOrErrorStateProps) {
  const isError = failure.kind !== 'empty_input';

  return (
    <main className="mx-auto flex min-h-[68vh] max-w-[720px] flex-col items-start justify-center px-4 py-14 sm:px-6">
      <div className="w-full rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-10">
        {isTestSample && isError && (
          <div className="mb-6 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#92400E]">
            <span className="font-semibold">Simulated error test:</span> You loaded the intentionally broken JSON sample to verify error handling. The app itself is working normally — click{' '}
            <button
              type="button"
              onClick={onResetSample}
              className="font-semibold underline underline-offset-2 hover:text-[#78350F]"
            >
              Load Tarangini sample
            </button>{' '}
            to return to the full report.
          </div>
        )}

        <div
          className={`inline-flex h-10 w-10 items-center justify-center rounded-md ${
            isError ? 'bg-[#FEF2F2] text-[#B91C1C]' : 'bg-[#EFF6FF] text-[#1D4ED8]'
          }`}
          aria-hidden="true"
        >
          {isError ? <AlertCircle className="h-5 w-5" /> : <FileJson className="h-5 w-5" />}
        </div>

        <h1 className="editorial-title mt-5 text-2xl font-medium tracking-tight text-[#0F172A] sm:text-3xl">
          {failure.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#475569]">{failure.message}</p>

        {failure.details && (
          <div className="mt-5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="text-xs font-medium text-[#64748B]">
              Parser message
              {failure.errorLocation
                ? ` · Line ${failure.errorLocation.line}, column ${failure.errorLocation.column}`
                : ''}
            </p>
            <p className="mt-1.5 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#B91C1C]">
              {failure.details}
            </p>
          </div>
        )}

        {failure.errorLocation && failure.errorLocation.snippet.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-md border border-[#E2E8F0] bg-[#FFFFFF]">
            <div className="border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2 text-xs font-medium text-[#64748B]">
              Excerpt around line {failure.errorLocation.line}
            </div>
            <div className="divide-y divide-[#F1F5F9] font-mono text-xs">
              {failure.errorLocation.snippet.map((row) => (
                <div
                  key={row.lineNumber}
                  className={`flex items-start gap-3 px-4 py-2 ${
                    row.isErrorLine ? 'bg-[#FEF2F2] text-[#991B1B]' : 'text-[#475569]'
                  }`}
                >
                  <span
                    className={`w-8 shrink-0 select-none text-right tabular-nums ${
                      row.isErrorLine ? 'font-semibold text-[#B91C1C]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {row.lineNumber}
                  </span>
                  <code className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-relaxed">
                    {row.text || ' '}
                  </code>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onResetSample}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Load Tarangini sample
          </button>
          <button
            type="button"
            onClick={onOpenDrawer}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {isError ? 'Fix in JSON editor' : 'Edit or upload JSON'}
          </button>
        </div>
      </div>
    </main>
  );
}

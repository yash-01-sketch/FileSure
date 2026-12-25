import { AlertCircle, FileJson, RotateCcw, Upload } from 'lucide-react';
import { AnalysisFailure } from '../lib/types';

interface EmptyOrErrorStateProps {
  failure: AnalysisFailure;
  onResetSample: () => void;
  onOpenDrawer: () => void;
}

export function EmptyOrErrorState({
  failure,
  onResetSample,
  onOpenDrawer,
}: EmptyOrErrorStateProps) {
  const isError = failure.kind !== 'empty_input';

  return (
    <main className="mx-auto flex min-h-[68vh] max-w-[680px] flex-col items-start justify-center px-4 py-16 sm:px-6">
      <div className="w-full rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-10">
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
          <pre className="mt-4 overflow-x-auto rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs text-[#B91C1C]">
            {failure.details}
          </pre>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onResetSample}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E293B]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Load Tarangini sample
          </button>
          <button
            type="button"
            onClick={onOpenDrawer}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Edit or upload JSON
          </button>
        </div>
      </div>
    </main>
  );
}

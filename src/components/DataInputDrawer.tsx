import { Download, FileUp, X } from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildLongStressTestSample,
  EMPTY_SAMPLE,
  MALFORMED_JSON_SAMPLE,
  TARANGINI_SAMPLE,
} from '../data/sampleData';
import { extractJsonErrorLocation } from '../lib/analyzeCompany';

interface DataInputDrawerProps {
  isOpen: boolean;
  currentJsonText: string;
  onClose: () => void;
  onApplyJson: (text: string, options?: { isMalformedPreset?: boolean }) => void;
  onDownloadRaw: () => void;
  onDownloadCleaned: () => void;
  hasValidData: boolean;
}

export function DataInputDrawer({
  isOpen,
  currentJsonText,
  onClose,
  onApplyJson,
  onDownloadRaw,
  onDownloadCleaned,
  hasValidData,
}: DataInputDrawerProps) {
  const [draft, setDraft] = useState(currentJsonText);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(currentJsonText);
    }
  }, [isOpen, currentJsonText]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const draftCheck = useMemo(() => {
    const trimmed = draft.trim();
    if (!trimmed) {
      return { status: 'empty' as const, message: 'Input is empty.' };
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          status: 'warning' as const,
          message: 'Valid JSON, but root must be an object with a "filings" array.',
        };
      }
      const filings = (parsed as { filings?: unknown }).filings;
      if (!Array.isArray(filings)) {
        return {
          status: 'warning' as const,
          message: 'Valid JSON, but missing a "filings" array.',
        };
      }
      return {
        status: 'valid' as const,
        message: `Valid JSON · ${filings.length} filing${filings.length === 1 ? '' : 's'} detected.`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON syntax.';
      const loc = extractJsonErrorLocation(trimmed, msg);
      return {
        status: 'error' as const,
        message: loc
          ? `Syntax error on line ${loc.line}, column ${loc.column}: ${msg}`
          : msg,
      };
    }
  }, [draft]);

  if (!isOpen) return null;

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setDraft(content);
      onApplyJson(content, { isMalformedPreset: false });
      onClose();
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyPreset = (text: string, isMalformedPreset = false) => {
    setDraft(text);
    onApplyJson(text, { isMalformedPreset });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Load or export company filings JSON"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-[560px] flex-col border-l border-[#E2E8F0] bg-[#FFFFFF] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4 sm:px-6">
          <div>
            <h2 className="editorial-title text-xl font-medium text-[#0F172A]">
              Load or export filings
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Paste JSON, upload a file, or test edge cases
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Working sample datasets */}
          <div>
            <p className="text-xs font-medium text-[#64748B]">Sample company datasets</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => applyPreset(JSON.stringify(TARANGINI_SAMPLE, null, 2))}
                className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-left transition-colors hover:border-[#94A3B8] hover:bg-[#FFFFFF]"
              >
                <span className="block text-xs font-semibold text-[#0F172A]">
                  Tarangini Packaging
                </span>
                <span className="mt-0.5 block text-[11px] text-[#64748B]">
                  Default 19-filing sample
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset(JSON.stringify(buildLongStressTestSample(), null, 2))
                }
                className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-left transition-colors hover:border-[#94A3B8] hover:bg-[#FFFFFF]"
              >
                <span className="block text-xs font-semibold text-[#0F172A]">
                  Long record (~230 rows)
                </span>
                <span className="mt-0.5 block text-[11px] text-[#64748B]">
                  19 years, pagination test
                </span>
              </button>
            </div>
          </div>

          {/* Edge-case error tests */}
          <div className="mt-4">
            <p className="text-xs font-medium text-[#64748B]">Edge-case tests (intentional empty / error views)</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => applyPreset(JSON.stringify(EMPTY_SAMPLE, null, 2))}
                className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-left transition-colors hover:border-[#94A3B8] hover:bg-[#FFFFFF]"
              >
                <span className="block text-xs font-semibold text-[#0F172A]">
                  Empty list test
                </span>
                <span className="mt-0.5 block text-[11px] text-[#64748B]">
                  Shows calm empty state
                </span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset(MALFORMED_JSON_SAMPLE, true)}
                className="rounded-md border border-[#FDE68A] bg-[#FFFBEB]/60 px-3 py-2.5 text-left transition-colors hover:border-[#F59E0B] hover:bg-[#FFFBEB]"
              >
                <span className="block text-xs font-semibold text-[#92400E]">
                  Broken JSON (error test)
                </span>
                <span className="mt-0.5 block text-[11px] text-[#B45309]">
                  Intentionally invalid syntax
                </span>
              </button>
            </div>
          </div>

          {/* File upload */}
          <div className="mt-6">
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileUpload}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:border-[#1D4ED8] hover:bg-[#EFF6FF]"
            >
              <FileUp className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              Upload a .json file
            </button>
          </div>

          {/* Paste JSON textarea + instant validation feedback */}
          <div className="mt-5">
            <label htmlFor="json-input" className="block text-xs font-medium text-[#64748B]">
              Paste JSON directly
            </label>
            <textarea
              id="json-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
              rows={11}
              placeholder='{ "company": "...", "filings": [ ... ] }'
              className="mt-2 w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] p-3 font-mono text-xs leading-relaxed text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
            <p
              className={`mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed ${
                draftCheck.status === 'valid'
                  ? 'text-[#15803D]'
                  : draftCheck.status === 'error'
                    ? 'text-[#B91C1C]'
                    : draftCheck.status === 'warning'
                      ? 'text-[#B45309]'
                      : 'text-[#64748B]'
              }`}
            >
              {draftCheck.message}
            </p>
          </div>

          {/* Export options */}
          {hasValidData && (
            <div className="mt-6 border-t border-[#E2E8F0] pt-5">
              <p className="text-xs font-medium text-[#64748B]">Download options</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onDownloadRaw}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Original JSON
                </button>
                <button
                  type="button"
                  onClick={onDownloadCleaned}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Cleaned &amp; annotated JSON
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-md px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyJson(draft, { isMalformedPreset: false });
              onClose();
            }}
            className="min-h-[40px] rounded-md bg-[#0F172A] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E293B]"
          >
            Analyze filings
          </button>
        </div>
      </div>
    </div>
  );
}

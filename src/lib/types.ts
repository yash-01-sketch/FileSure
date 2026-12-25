export type DisplayUnit = 'lakhs' | 'crores' | 'inr';

export interface RawFiling {
  id?: unknown;
  form?: unknown;
  filed?: unknown;
  financial_year?: unknown;
  directors?: unknown;
  capital_inr?: unknown;
  unit?: unknown;
  revenue?: unknown;
  profit?: unknown;
  shareholders?: unknown;
  shares?: unknown;
  raised_inr?: unknown;
  lender?: unknown;
  amount_inr?: unknown;
  name?: unknown;
  note?: unknown;
  [key: string]: unknown;
}

export interface RawCompanyPayload {
  note?: string;
  company?: string;
  filings?: RawFiling[];
  [key: string]: unknown;
}

export type FilingCategory =
  | 'Incorporation'
  | 'Accounts'
  | 'Annual return'
  | 'Share allotment'
  | 'Loan'
  | 'Director'
  | 'Other';

export type AnomalySeverity = 'action' | 'missing' | 'normalized';

export interface DataIssue {
  id: string;
  severity: AnomalySeverity;
  code: string;
  title: string;
  found: string;
  whyItMatters: string;
  howHandled: string;
  filingIds: string[];
  financialYear?: string;
}

export interface NormalizedFiling {
  uid: string;
  sourceIndex: number;
  id: string;
  form: string;
  category: FilingCategory;
  rawFiled: string | null;
  filedIso: string | null;
  filedDateValid: boolean;
  dateFormatFixed: boolean;
  financialYear: string | null;
  effectiveYear: string; // FY label used for grouping in the story timeline
  raw: RawFiling;

  // Status flags
  isDuplicate: boolean;
  duplicateOfUid?: string;
  isSuperseded: boolean;
  supersededByUid?: string;
  isRevised: boolean;
  isExcluded: boolean; // excluded from headline numbers (duplicate or superseded)
  excludeReason?: string;
  isMalformed: boolean;
  malformedReason?: string;

  // Accounts fields (normalized to INR)
  rawUnit?: string | null;
  unitNormalized?: string | null;
  rawRevenue?: number | null;
  rawProfit?: number | null;
  revenueInr?: number | null;
  profitInr?: number | null;
  suspectedUnitTypo?: boolean;
  suspectedUnitFrom?: string;
  suspectedUnitTo?: string;
  suggestedRevenueInr?: number | null;
  suggestedProfitInr?: number | null;
  isLateFiling?: boolean;
  daysAfterFyEnd?: number | null;

  // Revision delta if this filing revises a prior Accounts filing
  revisionDiff?: {
    previousId: string;
    previousRevenueInr: number | null;
    previousProfitInr: number | null;
    revenueDeltaInr: number | null;
    profitDeltaInr: number | null;
  };

  // Event-specific details
  directors?: string[];
  capitalInr?: number | null;
  shareholders?: number | null;
  shares?: number | null;
  raisedInr?: number | null;
  impliedSharePriceInr?: number | null;
  lender?: string | null;
  amountInr?: number | null;
  directorName?: string | null;
  note?: string | null;
  loanConflict?: boolean;

  // Linked issue IDs
  issueIds: string[];
}

export interface YearSummary {
  financialYear: string;
  startYear: number;
  isMissingFinancials: boolean;
  isMissingAnnualReturn: boolean;
  isFutureOrPartial: boolean;
  headline: string;
  narrative: string;
  filings: NormalizedFiling[];
  activeAccounts: NormalizedFiling | null;
  supersededAccounts: NormalizedFiling[];
  annualReturn: NormalizedFiling | null;
  revenueInr: number | null;
  profitInr: number | null;
  suggestedRevenueInr: number | null;
  suggestedProfitInr: number | null;
  hasUnitTypo: boolean;
  hasLoanConflict: boolean;
  hasIssues: boolean;
  marginPct: number | null;
  suggestedMarginPct: number | null;
  yoyRevenuePct: number | null;
  suggestedYoyRevenuePct: number | null;
  shareholders: number | null;
  eventsSummary: string[];
}

export interface DirectorRecord {
  name: string;
  role: 'Founder' | 'Appointed';
  joinedDate: string | null;
  leftDate: string | null;
  status: 'Active' | 'Resigned';
  filingIds: string[];
}

export interface LoanRecord {
  lender: string;
  amountInr: number | null;
  registeredDate: string | null;
  registeredId: string | null;
  repaidDate: string | null;
  repaidId: string | null;
  status: 'Active' | 'Repaid' | 'Date conflict';
  conflictNote?: string;
}

export interface CapitalSummary {
  incorporationCapitalInr: number | null;
  incorporationDate: string | null;
  totalRaisedInr: number;
  totalAllottedShares: number;
  totalCommittedInr: number;
  latestShareholders: number | null;
  latestShareholdersYear: string | null;
  initialShareholders: number | null;
  initialShareholdersYear: string | null;
}

export interface CompanyAnalysis {
  ok: true;
  companyName: string;
  sourceNote: string | null;
  rawPayload: RawCompanyPayload;
  rawFilingCount: number;
  activeFilingCount: number;
  excludedFilingCount: number;
  filings: NormalizedFiling[];
  years: YearSummary[];
  financialYears: YearSummary[]; // years that have active accounts (for charting)
  issues: DataIssue[];
  directors: DirectorRecord[];
  loans: LoanRecord[];
  capital: CapitalSummary;
  spanLabel: string;
  executiveSummary: string;
  hasSuspectedUnitTypo: boolean;
  unitTypoYear: string | null;
  unitTypoDetail: string | null;
  isVeryLong: boolean;
}

export interface ErrorSnippetLine {
  lineNumber: number;
  text: string;
  isErrorLine: boolean;
}

export interface AnalysisFailure {
  ok: false;
  kind: 'invalid_json' | 'invalid_structure' | 'empty_input';
  title: string;
  message: string;
  details?: string;
  errorLocation?: {
    line: number;
    column: number;
    snippet: ErrorSnippetLine[];
  };
}

export type AnalysisResult = CompanyAnalysis | AnalysisFailure;

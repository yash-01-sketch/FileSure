import { RawCompanyPayload, RawFiling } from '../lib/types';

export const TARANGINI_SAMPLE: RawCompanyPayload = {
  note: 'This company and every figure are made up.',
  company: 'Tarangini Packaging Private Limited',
  filings: [
    {
      id: 'S1001',
      form: 'Incorporation',
      filed: '2016-07-11',
      financial_year: null,
      directors: ['Meera Joshi', 'Arvind Rao'],
      capital_inr: 100000,
    },
    {
      id: 'S1014',
      form: 'Accounts',
      filed: '2017-10-28',
      financial_year: '2016-17',
      unit: 'rupees',
      revenue: 1840000,
      profit: -310000,
    },
    {
      id: 'S1015',
      form: 'Annual return',
      filed: '2017-11-26',
      financial_year: '2016-17',
      shareholders: 2,
    },
    {
      id: 'S1042',
      form: 'Accounts',
      filed: '2018-10-30',
      financial_year: '2017-18',
      unit: 'lakhs',
      revenue: 96.4,
      profit: 4.1,
    },
    {
      id: 'S1043',
      form: 'Annual return',
      filed: '2018-11-29',
      financial_year: '2017-18',
      shareholders: 2,
    },
    {
      id: 'S1077',
      form: 'Share allotment',
      filed: '2019-02-15',
      financial_year: null,
      shares: 15000,
      raised_inr: 4500000,
    },
    {
      id: 'S1081',
      form: 'Accounts',
      filed: '29/10/2019',
      financial_year: '2018-19',
      unit: 'lakhs',
      revenue: 214.7,
      profit: 18.2,
    },
    {
      id: 'S1081',
      form: 'Accounts',
      filed: '2019-10-29',
      financial_year: '2018-19',
      unit: 'lakhs',
      revenue: 214.7,
      profit: 18.2,
    },
    {
      id: 'S1102',
      form: 'Loan registered',
      filed: '2020-01-20',
      financial_year: null,
      lender: 'Sample Bank',
      amount_inr: 12000000,
    },
    {
      id: 'S1129',
      form: 'Accounts',
      filed: '2021-01-12',
      financial_year: '2019-20',
      unit: 'lakhs',
      revenue: 198.3,
      profit: -22.6,
    },
    {
      id: 'S1130',
      form: 'Director left',
      filed: '2020-12-02',
      financial_year: null,
      name: 'Arvind Rao',
    },
    {
      id: 'S1131',
      form: 'Director joined',
      filed: '2020-12-02',
      financial_year: null,
      name: 'Farah Khan',
    },
    {
      id: 'S1166',
      form: 'Accounts',
      filed: '2022-10-27',
      financial_year: '2021-22',
      unit: 'lakhs',
      revenue: 402.9,
      profit: 31.5,
    },
    {
      id: 'S1171',
      form: 'Accounts',
      filed: '2022-12-15',
      financial_year: '2021-22',
      unit: 'lakhs',
      revenue: 412.9,
      profit: 29.8,
      note: 'Revised',
    },
    {
      id: 'S1190',
      form: 'Loan repaid',
      filed: '2019-06-30',
      financial_year: null,
      lender: 'Sample Bank',
      amount_inr: 12000000,
    },
    {
      id: 'S1204',
      form: 'Accounts',
      filed: '2023-10-29',
      financial_year: '2022-23',
      unit: 'crores',
      revenue: 6.38,
      profit: 0.54,
    },
    {
      id: 'S1205',
      form: 'Annual return',
      filed: '2023-11-28',
      financial_year: '2022-23',
      shareholders: 5,
    },
    {
      id: 'S1239',
      form: 'Accounts',
      filed: '2024-10-30',
      financial_year: '2023-24',
      unit: 'lakhs',
      revenue: 8.91,
      profit: 0.77,
    },
    {
      id: 'S1266',
      form: 'Accounts',
      filed: '2025-10-30',
      financial_year: '2024-25',
      unit: 'lakhs',
      revenue: 1124.6,
      profit: 102.3,
    },
  ],
};

export const EMPTY_SAMPLE: RawCompanyPayload = {
  note: 'No filings recorded yet for this company.',
  company: 'Narmada Components Private Limited',
  filings: [],
};

export const MALFORMED_JSON_SAMPLE = `{
  "company": "Vindhya Logistics LLP",
  "filings": [
    { "id": "V201", "form": "Accounts", "filed": "2024-10-15", "revenue": 142.5,
  ]
}`;

export function buildLongStressTestSample(): RawCompanyPayload {
  const filings: RawFiling[] = [
    {
      id: 'L1001',
      form: 'Incorporation',
      filed: '2006-04-12',
      financial_year: null,
      directors: ['Rohan Deshmukh', 'Kavita Nair', 'Sanjay Kulkarni'],
      capital_inr: 500000,
    },
  ];

  const lenders = ['Deccan Commercial Bank', 'Western Industrial Finance', 'Sahyadri Bank'];
  const directorPool = [
    'Prakash Menon',
    'Neha Agarwal',
    'Vikramaditya Joshi',
    'Ananya Iyer',
    'Deepak Verma',
    'Sunita Patil',
    'Rajeev Bansal',
  ];

  let seq = 1002;
  let revenueCr = 0.48;
  let shareholders = 3;

  for (let start = 2006; start <= 2024; start++) {
    const endShort = String((start + 1) % 100).padStart(2, '0');
    const fy = `${start}-${endShort}`;
    const filedYear = start + 1;

    // Growth curve with a couple dips
    const multiplier = start === 2008 ? 0.88 : start === 2020 ? 0.82 : start === 2021 ? 1.38 : 1.18;
    revenueCr = Number((revenueCr * multiplier).toFixed(2));
    const margin = start === 2008 ? -0.04 : start === 2020 ? -0.02 : 0.065 + (start % 4) * 0.012;
    const profitCr = Number((revenueCr * margin).toFixed(2));

    // Skip 2014-15 annual return to show missing check
    if (start !== 2014) {
      filings.push({
        id: `L${seq++}`,
        form: 'Annual return',
        filed: `${filedYear}-11-${String(12 + (start % 15)).padStart(2, '0')}`,
        financial_year: fy,
        shareholders,
      });
    }

    // Mix units deliberately across the 19-year record
    const useCrores = start >= 2018 && start % 2 === 0;
    const useRupees = start === 2006;
    const accountsRecord: RawFiling = {
      id: `L${seq++}`,
      form: 'Accounts',
      filed:
        start === 2012
          ? `${String(28)}/10/${filedYear}`
          : `${filedYear}-10-${String(15 + (start % 14)).padStart(2, '0')}`,
      financial_year: fy,
      unit: useRupees ? 'rupees' : useCrores ? 'crores' : 'lakhs',
      revenue: useRupees
        ? Math.round(revenueCr * 10_000_000)
        : useCrores
          ? revenueCr
          : Number((revenueCr * 100).toFixed(2)),
      profit: useRupees
        ? Math.round(profitCr * 10_000_000)
        : useCrores
          ? profitCr
          : Number((profitCr * 100).toFixed(2)),
    };
    filings.push(accountsRecord);

    // Add duplicate once
    if (start === 2012) {
      filings.push({
        ...accountsRecord,
        filed: `${filedYear}-10-28`,
      });
    }

    // Add a revised filing once
    if (start === 2019) {
      filings.push({
        id: `L${seq++}`,
        form: 'Accounts',
        filed: `${filedYear}-12-11`,
        financial_year: fy,
        unit: 'lakhs',
        revenue: Number(((revenueCr + 0.14) * 100).toFixed(2)),
        profit: Number(((profitCr - 0.05) * 100).toFixed(2)),
        note: 'Revised',
      });
    }

    // Add lots of routine event filings to reach ~250 records
    for (let k = 0; k < 10; k++) {
      const month = String((k % 11) + 1).padStart(2, '0');
      const day = String(((k * 3 + start) % 27) + 1).padStart(2, '0');
      const dateStr = `${start}-${month}-${day}`;

      if (k === 1 && start % 3 === 0) {
        shareholders += 2;
        filings.push({
          id: `L${seq++}`,
          form: 'Share allotment',
          filed: dateStr,
          financial_year: null,
          shares: 5000 + start % 5 * 1000,
          raised_inr: (12 + (start % 6) * 4) * 100_000,
        });
      } else if (k === 4 && start % 4 === 1) {
        const lender = lenders[start % lenders.length];
        filings.push({
          id: `L${seq++}`,
          form: 'Loan registered',
          filed: dateStr,
          financial_year: null,
          lender,
          amount_inr: (50 + (start % 5) * 25) * 100_000,
        });
      } else if (k === 7 && start % 5 === 0) {
        const dName = directorPool[start % directorPool.length];
        filings.push({
          id: `L${seq++}`,
          form: 'Director joined',
          filed: dateStr,
          financial_year: null,
          name: dName,
        });
      } else {
        filings.push({
          id: `L${seq++}`,
          form: k % 2 === 0 ? 'Compliance certificate' : 'Board resolution filing',
          filed: dateStr,
          financial_year: fy,
          note:
            k % 2 === 0
              ? `Routine quarterly filing #${k + 1} submitted within statutory window for ${fy} operations.`
              : `Facility & governance update approved during board meeting #${k + 1} for FY ${fy}.`,
        });
      }
    }
  }

  return {
    note: 'Stress-test dataset (synthetic) with ~250 filings across 19 financial years.',
    company:
      'Kaveri Precision Industrial & Corrugated Packaging Systems Private Limited',
    filings,
  };
}

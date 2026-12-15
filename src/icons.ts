// Sector symbols use a common 24-unit stroke grid.
const paths:Record<string,string>={
  Industrials:'M3 20V9l6 4V9l6 4V4h4l2 16H3Zm4-3h1m4 0h1m4 0h1',
  Materials:'m3 9 4-5h10l4 5-9 11L3 9Zm0 0h18M9 9l3-5 3 5-3 11Z',
  'Real Estate':'M3 21h18M5 21V5l9-2v18m0-12h5v12M9 8h1m-1 4h1m-1 4h1',
  'Health Care':'M9 4h6v5h5v6h-5v5H9v-5H4V9h5Z',
  'Consumer Discretionary':'M4 8h16l1 12H3L4 8Zm5 2V6a3 3 0 0 1 6 0v4',
  'Consumer Staples':'M2 4h3l3 12h11l2-8H6M9 20h.1M18 20h.1M11 8v4m5-4v4',
  Financials:'M2 9 12 3l10 6H2Zm0 12h20M5 12v6m5-6v6m4-6v6m5-6v6M3 18h18',
  Utilities:'m14 2-10 12h7l-1 8 10-12h-7l1-8Z',
  Energy:'M12 3C10 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-12Zm-3 12a3 3 0 0 0 3 3',
  'Information Technology':'M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  'Communication Services':'M12 12v9m-3 0h6M6 5a9 9 0 0 0 0 13M18 5a9 9 0 0 1 0 13M9 8a5 5 0 0 0 0 7m6-7a5 5 0 0 1 0 7M12 11v1',
  Inflow:'M5 19 19 5M6 5h13v13',
  Outflow:'M5 5l14 14M6 19h13V6',
  Unchanged:'M4 9h16M4 15h16'
};
export const icon=(id:string)=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`;

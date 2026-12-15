export const funds='XLK XLE XLF XLV XLI XLY XLP XLC XLU XLB XLRE XOP XES XBI KRE XME XRT XHB XPH XHE XSD XSW XTL XAR XTN KBE KIE'.split(' ');
export const navURL=(t:string)=>`https://www.ssga.com/us/en/individual/library-content/products/fund-data/etfs/us/navhist-us-en-${t.toLowerCase()}.xlsx`;
export const holdingsURL=(t:string)=>`https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-${t.toLowerCase()}.xlsx`;

// Use the close as the effective timestamp, not the publication or download time.
const easternHour=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hourCycle:'h23'});
export function closeTime(date:string){
  const atUTC=Date.parse(date+'T16:00:00Z');
  const hour=Number(easternHour.format(atUTC));
  const early=['2026-11-27','2026-12-24','2027-11-26','2028-07-03','2028-11-24'].includes(date);
  return atUTC+((early?13:16)-hour)*3600000;
}

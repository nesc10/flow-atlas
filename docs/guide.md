# Flow Atlas reference

[Visual guide](https://nesc10.github.io/flow-atlas/design.html) · [中文图解](https://nesc10.github.io/flow-atlas/design.html#zh)

## Local JSON API

Start the server with `npm start`. Open the [API index](http://127.0.0.1:8732/api/v1) for example requests. In the app, click the date and choose **View JSON** for the current layer, industry supply chain or time window. The API runs on loopback and supports GET and HEAD. It needs no brokerage credentials.

| Query | Result |
| --- | --- |
| [Sector estimates](http://127.0.0.1:8732/api/v1/flows?level=sector&window=24h) | All 11 GICS sectors ranked by signed flow |
| [Materials](http://127.0.0.1:8732/api/v1/flows?level=industry&sector=Materials) | Industries in the Materials sector |
| [Steel companies](http://127.0.0.1:8732/api/v1/flows?level=company&industry=Steel&window=5d) | Five-session estimates by issuer in Steel |
| [NVDA](http://127.0.0.1:8732/api/v1/flows?ticker=NVDA&window=latest) | Latest closing estimate and per-fund contributions |
| [Steel supply chain](http://127.0.0.1:8732/api/v1/supply?industry=Steel) | Direct suppliers and buyers, historical input ratios and ETF estimates |
| [ETF snapshot](http://127.0.0.1:8732/api/v1/snapshot) | Matched weights and six daily observations per fund |

`/api/v1/flows` accepts `level=sector|industry|company` and exact case-insensitive filters for `sector`, `industry` and `ticker`. A ticker implies the company level. An industry implies the industry level unless a company breakdown is requested. URL-encode names containing spaces and ampersands. Invalid parameters return 400 and unknown entries return 404. Company results combine all included share classes for that issuer.

For flows and supply, `window=24h` is the default. Use `5d` for the latest five trading sessions or `latest` for the last known close regardless of age. Check `available`, `latestClose` and `closeUtc` before interpreting the numbers. A missing observation yields `flowUsd: null`. An observed zero yields `flowUsd: 0`. Each contribution includes the fund ticker, holdings date, weight in percentage points and signed estimated USD allocation.

`/api/v1/supply` requires one industry. The historical ratio `inputShareOfBuyerOutput` is a fraction, so 0.025 represents 2.5%. The production data remains available after an ETF observation expires. An industry without a production proxy returns a null activity and empty neighbor lists. The [API](../scripts/api.ts) and [visualization](../src/scene.ts) share the same estimate and industry mapping.

## Estimation windows

**24h** includes a daily close only if it falls in the last 24 hours. When that window is empty, choose the last close separately. **5D** sums the latest five daily changes in shares, each multiplied by that day's closing NAV. To estimate the five-day allocation, the latest available matched portfolio is held fixed across the five sessions. This approximation does not reconstruct historical rebalancing. The date opens the rankings and data sources.

The [calculation](../src/flows.ts) uses 11 State Street sector ETFs and 16 industry ETFs. For each fund, multiply the change in shares outstanding from the last trading close by current closing NAV. Multiply that value by each matched security's percentage of fund assets and sum by industry and sector. Portfolio weights come from the current or previous trading session. Cash, nonmembers and other unmatched assets remain outside the estimates. Portfolio overlaps represent separate fund positions. Each share class contributes its own matched weight to one issuer, one sub-industry and one sector. Stock returns and trading volume do not enter the calculation.

These are end-of-day ETF estimates. The [ICI description of ETF operations](https://www.ici.org/faqs/faqs_etfs) explains that creations and redemptions may occur in kind. The figures cannot establish intraday buying pressure, individual stock trades, underlying investor identities or total US market flows.

The effective observation time is the [NYSE close](https://www.nyse.com/trade/hours-calendars) in New York, using published early closes through 2028. An observation is eligible from its close until exactly 24 hours later. Weekends, holidays and reporting delays can leave the window empty. The issuer's posting time may be later than the close.

## Production data

The [2017 BEA use table](https://apps.bea.gov/industry/xls/io-annual/Use_SUT_Framework_2017_DET.xlsx) reports 402 commodity rows and 402 industry columns. Positive purchases across different codes with positive buyer output provide 43,940 eligible records. Divide each purchase by its buyer's basic-price output in row T018 to calculate input intensity. Read the [BEA definition of intermediate inputs](https://www.bea.gov/help/faq/185).

The [industry network](../src/network.ts) uses one representative endpoint per mapped production category. In **Supply chain**, the selected activity is matched with up to five upstream and five downstream groups by input intensity. An upstream match takes precedence when a pair trades in both directions. These relationships are national averages, with no assertion of contracts between particular companies.

For example, US limited-service restaurants recorded $4,402 million of data processing and hosting and $1,096 million of wireless services against $317,136 million of gross output in 2017. Both remain inspectable in the direct input list. Select Restaurants, then the center, to inspect the full input list. The separate market estimate for restaurant stocks uses ETF positions.

The [S&P 500 constituent list, revision 1390039731](https://en.wikipedia.org/w/index.php?title=List_of_S%26P_500_companies&oldid=1390039731) was cross-checked against [State Street SPY holdings](https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-spy.xlsx) on December 11, 2026. This fixed universe covers 503 listings from 500 issuers in 128 sub-industries. [BEA activity mappings](../src/activities.ts) are editorial proxies. Industrial Conglomerates and Multi-Sector Holdings have market coverage without a single production proxy. The public data group copper with nickel, lead and zinc, and iron with gold, silver and other ores.

## Refresh and rebuild

Run `npm run refresh` once before the first local build, or anytime to force a full download. While `npm start` runs, the [server](../scripts/serve.ts) checks at startup and every 30 minutes even when no browser is open. It skips downloads until 19 hours after the saved US close. The [collector](../scripts/refresh.ts) checks XLK first and fetches the remaining workbooks only when a newer close appears. All 27 funds must agree on six session dates and pass the holdings checks before replacing the snapshot. A failed check keeps the previous file and the next check retries. An open page polls the local API every minute.

The [public demo](https://nesc10.github.io/flow-atlas/) uses fixed, fictional fund examples. An offline `index.html` uses the snapshot bundled at build time. Neither downloads new fund data. Membership, industry mappings and BEA tables require separate review.

For an offline import, run `npm run refresh -- /path/to/files` with one `nav<ticker>.xlsx` and one `<ticker>.xlsx` per fund in lowercase.

Run `npm run build` to bundle the latest snapshot for offline use, then open `index.html`. Run `npm test` after importing the data. To rebuild the universe and production tables, see the [snapshot script](../scripts/snapshot.ts) and [source hashes](../src/data/sources.json). Check the date-specific assumptions before changing the universe.

## Data attribution

The [constituent data](../src/data/market.json) adapts the [S&P 500 list](https://en.wikipedia.org/w/index.php?title=List_of_S%26P_500_companies&oldid=1390039731) by Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The adaptation selects ticker, company, sector, sub-industry and CIK fields, converts the rows to JSON and retains that license. Source for the [production data](../src/data/economy.json) is the [U.S. Bureau of Economic Analysis](https://www.bea.gov/help/faq/145).

The repository excludes downloaded fund workbooks, the ETF snapshot and local bundles. Check the [State Street terms](https://www.ssga.com/us/en/footer/terms-and-conditions) for your use of its data. The code license covers the project code. Third-party data retains its own terms.

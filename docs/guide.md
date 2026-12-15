# Flow Atlas reference

[简体中文](guide.zh-CN.md) · [README](../README.md)

## Local JSON API

Follow the [first-run instructions](../README.md#run-locally), then open the [API index](http://127.0.0.1:8732/api/v1) for example requests. In the app, click the date and choose **View JSON** for the current layer, industry supply chain or time window. The API runs on loopback and supports GET and HEAD. It needs no brokerage credentials.

| Query | Result |
| --- | --- |
| [Sector estimates](http://127.0.0.1:8732/api/v1/flows?level=sector&window=24h) | All 11 GICS sectors ranked by signed flow |
| [Materials](http://127.0.0.1:8732/api/v1/flows?level=industry&sector=Materials) | Industries in the Materials sector |
| [Steel companies](http://127.0.0.1:8732/api/v1/flows?level=company&industry=Steel&window=5d) | Five-session estimates by issuer in Steel |
| [NVDA](http://127.0.0.1:8732/api/v1/flows?ticker=NVDA&window=latest) | Latest closing estimate and per-fund contributions |
| [S&P 500 supply chain](http://127.0.0.1:8732/api/v1/supply?level=sector) | All 11 sectors with up to three suppliers and buyers per side by 2017 cross-sector input value |
| [Materials supply chain](http://127.0.0.1:8732/api/v1/supply?sector=Materials) | Each Materials industry and its upstream and downstream links selected by 2017 input share |
| [Steel supply chain](http://127.0.0.1:8732/api/v1/supply?industry=Steel) | Direct suppliers and buyers, historical input ratios and ETF estimates |
| [ETF snapshot](http://127.0.0.1:8732/api/v1/snapshot) | Matched weights and six daily observations per fund |

`/api/v1/flows` accepts `level=sector|industry|company` and exact case-insensitive filters for `sector`, `industry` and `ticker`. A ticker implies the company level. An industry implies the industry level unless a company breakdown is requested. URL-encode names containing spaces and ampersands. Invalid parameters return 400 and unknown entries return 404. Company results combine all included share classes for that issuer.

For flows and supply, `window=24h` is the default. Use `5d` for the latest five trading sessions or `latest` for the last known close regardless of age. Check `available`, `latestClose` and `closeUtc` before interpreting the numbers. A missing observation yields `flowUsd: null`. An observed zero yields `flowUsd: 0`. Each contribution includes the fund ticker, holdings date, weight in percentage points and signed estimated USD allocation.

`/api/v1/supply` takes one scope selector. Use `level=sector` for the index, `sector=Materials` for a sector or `industry=Steel` for a single industry. Each overview row returns up to three `suppliers` and three `buyers`. The existing `supplier` and `buyer` fields contain each list's first entry or null. The single-industry v1 endpoint retains its five-per-side sample, with upstream matches taking precedence. The map builds its full lists directly from the historical data. An industry without a production proxy returns a null activity and empty neighbor lists.

The [local API](../scripts/api.ts) retains two historical fields for reproducibility. `inputUsdMillions` gives the input value in millions of dollars and `inputShareOfBuyerOutput` gives the fraction of buyer output. Both refer to `year: 2017` and remain available after an ETF observation expires. The selected `window` applies only to the ETF estimate in `flowUsd`. The [map](../src/scene.ts) omits historical amounts and percentages.

## Estimation windows

**24h** includes a daily close only if it falls in the last 24 hours. When that window is empty, choose the last close separately. **5D** sums the latest five daily changes in shares, each multiplied by that day's closing NAV. To estimate the five-day allocation, the latest available matched portfolio is held fixed across the five sessions. This approximation does not reconstruct historical rebalancing. Select the net amount or date to see the largest inflows and outflows in the current view.

The [calculation](../src/flows.ts) uses 11 State Street sector ETFs and 16 industry ETFs by default. For each fund, multiply the change in shares outstanding from the last trading close by current closing NAV. Multiply that value by each matched security's percentage of fund assets and sum by industry and sector. Portfolio weights come from the current or previous trading session. Cash, nonmembers and other unmatched assets remain outside the estimates. Portfolio overlaps represent separate fund positions. Each share class contributes its own matched weight to one issuer, one sub-industry and one sector. Stock returns and trading volume do not enter the calculation.

These are end-of-day ETF estimates. The [ICI description of ETF operations](https://www.ici.org/faqs/faqs_etfs) explains that creations and redemptions may occur in kind. The figures cannot establish intraday buying pressure, individual stock trades, underlying investor identities or total US market flows.

The effective observation time is the [NYSE close](https://www.nyse.com/trade/hours-calendars) in New York, using published early closes through 2028. An observation is eligible from its close until exactly 24 hours later. Weekends, holidays and reporting delays can leave the window empty. The issuer's posting time may be later than the close.

## Production data

**Supply chain** shows historical relationships derived from the [2017 BEA use table](https://apps.bea.gov/industry/xls/io-annual/Use_SUT_Framework_2017_DET.xlsx). Blue lines of equal width point from suppliers to buyers. These US industry records cannot establish present-day purchases or contracts between individual companies. Dates, colors and dollar figures on the nodes refer to ETF flow estimates for the selected window.

The [network](../src/network.ts) selects representative links from 402 commodity rows and 402 industry columns. A positive purchase across different codes and positive buyer output are required, leaving 43,940 eligible records. See the [BEA definition of intermediate inputs](https://www.bea.gov/help/faq/185).

Each center node shows up to three suppliers and three buyers. The index overview selects links by total 2017 input value across distinct activity pairs. It counts each mapped activity once and excludes activities shared by multiple sectors. The API calculates each sector share using the combined output of the buyer sector's mapped activities. Industry links are selected by input value divided by the buyer's basic-price output in row T018.

Hover over a node to highlight its direct links. Select any node for the full list of mapped suppliers and buyers. Blue dots mark the top three on each side. A peer appears once per direction and can appear on both sides. Choose **Explore industries** to open a sector and **Explore industry** to focus on one industry. Select its center node, then **Industry details → Direct inputs** for an alphabetical list of goods and services used in 2017.

Each cloud build checks the [current S&P 500 list](https://en.wikipedia.org/wiki/List_of_S%26P_500_companies) against [State Street SPY holdings](https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-spy.xlsx). The [membership check](../scripts/members.ts) requires 500 unique issuers in 11 sectors and verifies every stock symbol. Listing and sub-industry counts can change. Click the date in the map for the actual SPY date, current counts and Wikipedia revision. A mismatch stops deployment. [BEA activity mappings](../src/activities.ts) are editorial proxies. Industrial Conglomerates and Multi-Sector Holdings have market coverage without a single production proxy. The public data group copper with nickel, lead and zinc, and iron with gold, silver and other ores.

## ETF configuration

Edit [config/etfs.yaml](../config/etfs.yaml) to change the State Street sample. List each ticker once under `sectors` or `industries`. Sector funds must have more than 95% of assets matched to index members. Use tickers from those lists for `probes.nav` and `probes.holdings`, the two files checked for updates. Funds must use the same State Street workbook formats.

After editing, stop the local server and run `npm run refresh`, `npm run build` and `npm run start`. The public build requires coverage of every S&P 500 company.

## Refresh and rebuild

[GitHub Actions](../.github/workflows/pages.yml) schedules 11 checks per week in New York time. At 02:07 Tuesday through Saturday it checks NAV and shares. At 09:37 Monday through Saturday it checks holdings and retries any missing data. Monday covers late Friday releases. Late files wait for the next check. [GitHub may delay runs or pause them after 60 days of repository inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

For the December 14, 2026 close, the 27 [NAV and share files](https://www.ssga.com/us/en/individual/library-content/products/fund-data/etfs/us/navhist-us-en-xph.xlsx) had last-modified times between 01:31 and 01:52 the next morning. [Holdings files](https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-xlb.xlsx) ranged from 06:11 to 09:21. This sample informed the schedule. File modification times cannot establish when a file first became available.

The [date check](../scripts/updates.ts) compares issuer workbooks with the [published dates](https://nesc10.github.io/flow-atlas/status.json). By default it samples XPH for a new close, XLB for pending portfolio weights and SPY for index verification. A new date triggers full collection and validation of membership and six matching closes across all configured ETFs. **Prelim** means some weights still come from the previous session. Once all holdings match the close, the map is recalculated. Unchanged dates skip deployment. Failed checks leave the previous site online. Code pushes rebuild the site even if dates have not changed.

The [online map](https://nesc10.github.io/flow-atlas/) shows the last verified session (1D) or five sessions (5D). It publishes independently calculated estimates rounded to four significant digits. Grouped inflows and outflows are rounded separately from net values, so small differences are possible. Individual fund records, weights, shares and NAV histories are excluded.

After [local setup](../README.md#run-locally), use `npm run start` for later visits. The [server](../scripts/serve.ts) checks at startup and every 30 minutes. With complete holdings it waits until the next weekday close before contacting the issuer. An open browser polls the API every minute. To update membership, stop the server and repeat the README steps from `npm run members` onward.

For offline import, run `npm run members -- /path/to/files` with `members.html` and `spy.xlsx`, then `npm run refresh -- /path/to/files` with one `nav<ticker>.xlsx` and one `<ticker>.xlsx` per fund in lowercase. Use `npm run build` to bundle them. The [BEA import](../scripts/snapshot.ts) is separate and uses `npm run snapshot -- /path/to/files` with `bea.xlsx`.

## Data attribution

The [constituent importer](../scripts/members.ts) adapts the [S&P 500 list](https://en.wikipedia.org/wiki/List_of_S%26P_500_companies) by Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The adaptation selects ticker, company, sector, sub-industry and CIK fields, converts the rows to JSON and retains that license. Source for the [production data](../src/data/economy.json) is the [U.S. Bureau of Economic Analysis](https://www.bea.gov/help/faq/145).

The repository excludes downloaded fund workbooks, the ETF snapshot and local bundles. Check the [State Street terms](https://www.ssga.com/us/en/footer/terms-and-conditions) for your use of its data. The code license covers the project code. Third-party data retains its own terms.

# Flow Atlas · [Try the interactive demo](https://nesc10.github.io/flow-atlas/)

No installation required. The demo uses simulated ETF flows and published industry relationships. [Visual guide](https://nesc10.github.io/flow-atlas/design.html) · [中文图解](https://nesc10.github.io/flow-atlas/design.html#zh)

Explore estimated ETF inflows and outflows across the S&P 500, then trace an industry’s suppliers and buyers. The map covers **11 sectors, 128 sub-industries and 500 companies**.

| ETF flows | Steel supply chain |
| :---: | :---: |
| ![Estimated ETF inflows and outflows across S&P 500 sectors](docs/images/etf-flows.jpg) | ![Steel suppliers on the left and buyers on the right](docs/images/steel-supply-chain.jpg) |

## Run locally

Requires Node.js 22.18+, npm, `curl` and `unzip`. No API key is needed.

```sh
git clone https://github.com/nesc10/flow-atlas.git
cd flow-atlas
npm ci
npm run refresh
npm run build
npm start
```

Open [127.0.0.1:8732](http://127.0.0.1:8732/). The first refresh downloads data for 27 ETFs. Keep the server running for [automatic updates](docs/guide.md#refresh-and-rebuild), even with the browser closed.

## Try it

1. Select **Materials → Steel** to see funds and companies. Green means inflow, red means outflow, solid gray means zero net flow and a dashed ring means no data.
2. Switch to **Supply chain** and click a blue line to see the input cost as a share of the buyer’s output.
3. Press `/` to search by ticker or industry. Compare **1D** and **5D** in the demo. Locally, choose **Last close** if **24h** is empty.

The map uses daily ETF estimates and historical US production data. Supply links do not track cash transfers.

[Local API](docs/guide.md#local-json-api) · [Data and methodology](docs/guide.md#estimation-windows)

The code is licensed under [Apache-2.0](LICENSE). [Third-party data](docs/guide.md#data-attribution) retains its own terms.

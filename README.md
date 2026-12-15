# Flow Atlas

[简体中文](README.zh-CN.md)

Explore estimated ETF flows across the S&P 500. Follow a sector down to individual companies or trace an industry’s suppliers and buyers.

## Try it

**[Try the interactive demo](https://nesc10.github.io/flow-atlas/)** · No installation required.

GitHub Actions checks 27 ETFs [the morning after each close](docs/guide.md#refresh-and-rebuild). **1D** shows the latest verified close and **5D** covers five trading sessions. **Prelim** means some portfolio weights are from the previous session. Select the date for sources.

| ETF flows | Steel supply chain |
| :---: | :---: |
| ![Estimated ETF flows across sectors](docs/images/etf-flows.jpg) | ![Steel suppliers and buyers](docs/images/steel-supply-chain.jpg) |

1. Select **Materials → Steel** or press `/` to find a company. Green means inflow, red means outflow, solid gray means zero and a dashed ring means no estimate.
2. **Supply chain** keeps the same scope and time window. Start with all 11 sectors, then open a sector or industry. Select a blue line to inspect the underlying US production data.

## Run locally

Requires Git, Node.js 22.18+, npm, curl and unzip. No API key required.

```bash
git clone https://github.com/nesc10/flow-atlas.git
cd flow-atlas
npm ci
npm run members
npm run refresh
npm run build
npm run start
```

Open [localhost:8732](http://127.0.0.1:8732/). For later visits, run `npm run start` in the project directory.

[Local API](docs/guide.md#local-json-api) · [Methodology](docs/guide.md#estimation-windows) · [Apache-2.0](LICENSE) · [Data credits](docs/guide.md#data-attribution)

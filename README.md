# Flow Atlas

[简体中文](README.zh-CN.md)

Explore estimated ETF flows across S&P 500 sectors, industries and companies alongside historical supply links from the 2017 BEA use table.

## Try it

**[Try the interactive demo](https://nesc10.github.io/flow-atlas/)** · No installation required.

| ETF flows | Steel supply chain |
| :---: | :---: |
| ![Estimated net ETF flows across the 11 S&P 500 sectors](docs/images/etf-flows.jpg) | ![Historical links to the steel industry with ETF flow estimates on the nodes](docs/images/steel-supply-chain.jpg) |

Select **Materials → Steel → Supply chain**. Each center node shows up to three historical links per side. Hover to highlight connections or select a node to see all mapped suppliers and buyers. The selected dates apply only to ETF estimates on the nodes. Press `/` to find a company.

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

Open [localhost:8732](http://127.0.0.1:8732/).

[Local API](docs/guide.md#local-json-api) · [Methodology](docs/guide.md#estimation-windows) · [Apache-2.0](LICENSE) · [Data credits](docs/guide.md#data-attribution)

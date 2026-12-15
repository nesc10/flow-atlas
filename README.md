# Flow Atlas

[简体中文](README.zh-CN.md) · [Visual guide](https://nesc10.github.io/flow-atlas/design.html)

Explore estimated ETF flows across the S&P 500. Follow a sector down to individual companies or trace an industry’s suppliers and buyers.

## Try it

**[Try the interactive demo](https://nesc10.github.io/flow-atlas/)** · No installation required.

GitHub Actions checks membership and 27 ETFs daily. **1D** shows the latest verified close and **5D** covers five trading sessions. Select the date to see the sources.

| ETF flows | Steel supply chain |
| :---: | :---: |
| ![Estimated ETF flows across sectors](docs/images/etf-flows.jpg) | ![Steel suppliers and buyers](docs/images/steel-supply-chain.jpg) |

1. Select **Materials → Steel** or press `/` to find a company. Green means inflow, red means outflow, solid gray means zero and a dashed ring means no estimate.
2. Switch to **Supply chain** and select a blue line to see the input as a share of the buyer’s output.

## Run locally

Requires Git, Bash, Node.js 22.18+, npm, curl and unzip. No API key required.

```bash
git clone https://github.com/nesc10/flow-atlas.git && bash flow-atlas/start.sh
```

Open [localhost:8732](http://127.0.0.1:8732/). The script installs dependencies, verifies membership, downloads 27 ETFs and starts the app. Inside the project, use `npm start` for later visits.

[Local API](docs/guide.md#local-json-api) · [Methodology](docs/guide.md#estimation-windows) · [Apache-2.0](LICENSE) · [Data credits](docs/guide.md#data-attribution)

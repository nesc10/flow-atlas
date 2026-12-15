# Flow Atlas

[English](README.md)

在一张图上查看标普 500 各板块的 ETF 资金流估算，逐层展开到行业和公司，或追踪上下游供应关系。

## 试用

**[打开在线 Demo](https://nesc10.github.io/flow-atlas/)** · 无需安装。

GitHub Actions 在[收盘次日上午](docs/guide.zh-CN.md#更新机制)检查 27 只 ETF 的数据。**1D** 显示最近一次核验的收盘估算，**5D** 覆盖五个交易日。**Prelim** 表示部分持仓权重暂用上一交易日的数据。点击日期可查看来源。

| ETF 资金流 | 钢铁行业上下游 |
| :---: | :---: |
| ![板块资金流估算](docs/images/etf-flows.jpg) | ![钢铁行业供应商与采购方](docs/images/steel-supply-chain.jpg) |

1. 点击 **Materials → Steel** 或按 `/` 搜索公司。绿色表示净流入，红色表示净流出，实心灰点表示净额为零，虚线空心圈表示缺数据。
2. 切换到 **Supply chain** 会保留当前范围和时间窗口。从标普 500 的 11 个板块逐层展开到行业，点击蓝线可查看对应的美国行业投入产出数据。

## 本地运行

需安装 Git、Node.js 22.18+、npm、curl 和 unzip。无需 API 密钥。

```bash
git clone https://github.com/nesc10/flow-atlas.git
cd flow-atlas
npm ci
npm run members
npm run refresh
npm run build
npm run start
```

打开 [localhost:8732](http://127.0.0.1:8732/) 即可使用。后续只需在项目目录运行 `npm run start`。

[中文 API 文档](docs/guide.zh-CN.md#本地-json-api) · [计算方法](docs/guide.zh-CN.md#计算方法) · [更新机制](docs/guide.zh-CN.md#更新机制) · [Apache-2.0](LICENSE) · [数据来源](docs/guide.zh-CN.md#数据来源)

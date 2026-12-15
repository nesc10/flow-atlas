# Flow Atlas

[English](README.md)

查看标普 500 各板块、行业和公司的 ETF 资金流估算，追踪产业链上下游。

## 试用

**[打开在线 Demo](https://nesc10.github.io/flow-atlas/)** · 无需安装。

| ETF 资金流 | 钢铁行业上下游 |
| :---: | :---: |
| ![板块资金流估算](docs/images/etf-flows.jpg) | ![钢铁行业供应商与采购方](docs/images/steel-supply-chain.jpg) |

点击右上角「中文」，选择「材料 → 钢铁 → 供应链」查看上下游。按 `/` 搜索公司。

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

打开 [localhost:8732](http://127.0.0.1:8732/)。

[中文 API 文档](docs/guide.zh-CN.md#本地-json-api) · [计算方法](docs/guide.zh-CN.md#计算方法) · [Apache-2.0](LICENSE) · [数据来源](docs/guide.zh-CN.md#数据来源)

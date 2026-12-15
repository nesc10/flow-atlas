# Flow Atlas

[English](README.md)

在一张图上查看标普 500 各板块的 ETF 资金流估算，逐层展开到行业和公司，或追踪上下游供应关系。

## 试用

**[打开在线 Demo](https://nesc10.github.io/flow-atlas/)** · 无需安装。

GitHub Actions 每天核验成分股，采集 27 只 ETF 的数据并发布汇总估算。**1D** 代表最近一次核验的收盘，**5D** 覆盖五个交易日。点击日期可查看数据来源。

| ETF 资金流 | 钢铁行业上下游 |
| :---: | :---: |
| ![板块资金流估算](docs/images/etf-flows.jpg) | ![钢铁行业供应商与采购方](docs/images/steel-supply-chain.jpg) |

1. 点击 **Materials → Steel** 或按 `/` 搜索公司。绿色表示净流入，红色表示净流出，实心灰点表示净额为零，虚线空心圈表示缺数据。
2. 切换到 **Supply chain**，点击蓝线查看该项投入占采购方总产出的比例。

## 本地运行

需安装 Git、Bash、Node.js 22.18+、npm、curl 和 unzip。无需 API 密钥。

```bash
git clone https://github.com/nesc10/flow-atlas.git && bash flow-atlas/start.sh
```

脚本会安装依赖、核验成分股、采集 27 只 ETF 的数据并启动服务。打开 [localhost:8732](http://127.0.0.1:8732/) 即可使用。之后在项目目录运行 `npm start` 即可。

[本地 API](docs/guide.md#local-json-api) · [计算方法](docs/guide.md#estimation-windows) · [Apache-2.0](LICENSE) · [数据来源](docs/guide.md#data-attribution)

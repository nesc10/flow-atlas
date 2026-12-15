# Flow Atlas 使用参考

[English](guide.md) · [中文 README](../README.zh-CN.md) · [在线 Demo](https://nesc10.github.io/flow-atlas/)

## 本地 JSON API

按[本地运行](../README.zh-CN.md#本地运行)启动服务后，打开 [API 索引](http://127.0.0.1:8732/api/v1)，或点击图中日期并选择 **View JSON**。接口仅监听本机，支持 `GET` 和 `HEAD`，无需密钥。GitHub Pages 只提供静态汇总图。

```bash
curl 'http://127.0.0.1:8732/api/v1/flows?sector=Real+Estate&window=latest'
curl 'http://127.0.0.1:8732/api/v1/supply?industry=Steel&window=5d'
```

| 查询示例 | 返回内容 |
| --- | --- |
| [板块排名](http://127.0.0.1:8732/api/v1/flows?level=sector&window=24h) | 11 个 GICS 板块，按估算净额从高到低排列 |
| [材料板块](http://127.0.0.1:8732/api/v1/flows?level=industry&sector=Materials) | 材料板块下各细分行业的估算 |
| [钢铁公司](http://127.0.0.1:8732/api/v1/flows?level=company&industry=Steel&window=5d) | 钢铁行业各公司近五个交易日的估算 |
| [英伟达](http://127.0.0.1:8732/api/v1/flows?ticker=NVDA&window=latest) | 最近收盘的估算及各 ETF 的贡献 |
| [钢铁产业链](http://127.0.0.1:8732/api/v1/supply?industry=Steel) | 直接供应商、采购方、历史投入占比及 ETF 估算 |
| [ETF 快照](http://127.0.0.1:8732/api/v1/snapshot) | 各基金匹配到的持仓权重和最近六次收盘记录 |

### 查询参数

`/api/v1/flows` 的 `level` 可选 `sector`、`industry`、`company`，默认按板块汇总。按 `industry` 筛选时默认返回行业，按 `ticker` 筛选时返回公司。同一公司的多类股票合并计算。筛选值使用英文全名或股票代码，忽略大小写，空格和 `&` 需进行 URL 编码。

`/api/v1/supply` 必须指定一个 `industry`。返回的 `suppliers` 为上游，`buyers` 为下游。`inputUsdMillions` 以百万美元计，`inputShareOfBuyerOutput` 为投入占采购方总产出的比例，`0.025` 表示 2.5%。ETF 过期后仍可查产业关系。行业缺少对应的生产活动时，`activity` 为 `null`，上下游列表为空。

两个接口都支持 `window`。默认的 `24h` 只纳入过去 24 小时内的收盘，`latest` 取最近一次已核验的收盘，`5d` 汇总最近五个交易日。参数无效、重复或不兼容时返回 `400`，找不到对应行业、板块或公司时返回 `404`。详见[接口实现](../scripts/api.ts)。

### 如何读返回值

先看 `available`、`latestClose` 和 `closeUtc`，分别表示窗口内是否有可用记录、最近收盘交易日和对应的 UTC 时间。周末或发行方延迟发布时，`24h` 可能为空，可改用 `latest`。

| 字段 | 含义 |
| --- | --- |
| `flowUsd` | 美元估算净额，正数表示流入，负数表示流出 |
| `flowUsd: 0` | 有数据，净额为零，对应实心灰点 |
| `flowUsd: null` | 缺少有效收盘或匹配持仓，对应虚线空心圈 |
| `contributions` | 各 ETF 的代码、持仓日期、权重和美元贡献。这里的 `weightPct` 为百分数，`2.5` 表示 2.5% |

## 计算方法

[估算程序](../src/flows.ts)对 11 只板块 ETF 和 16 只行业 ETF 分别计算「流通份额日变化 × 当日收盘净值 × 持仓权重」，再按公司、行业或板块汇总。五日估算将每日份额变化乘以当日净值，统一使用最新匹配的持仓权重。现金和未匹配资产不参与分配。

数据按[纽交所收盘时间](https://www.nyse.com/markets/hours-calendars)归属交易日，已纳入截至 2028 年公布的提前收盘日。[ETF 申赎可能以实物完成](https://www.ici.org/faqs/faqs_etfs)，这些估算无法还原个股实际交易、盘中资金去向或全市场净流量。股价涨跌和成交量不参与计算。

## 更新机制

[GitHub Actions](../.github/workflows/pages.yml) 按纽约当地时间运行，自动适应夏令时。工作日 16:07 和 20:07 检查收盘数据，提前收盘日增加 13:07 检查。周一至周六 01:56、02:56 检查夜间发布的净值与份额，09:26、11:26 再检查持仓。[GitHub 可能延迟执行](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)，实际更新取决于文件何时到齐。

以 2026 年 12 月 14 日收盘为例，27 只 ETF 的[净值与份额文件](https://www.ssga.com/us/en/individual/library-content/products/fund-data/etfs/us/navhist-us-en-xph.xlsx)最后修改时间落在次日 01:31 至 01:52，[持仓文件](https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-xlb.xlsx)落在 06:11 至 09:21。这是单批文件的观察结果，无法据此确定首次公开时间。

[检查程序](../scripts/updates.ts)先对照[线上快照日期](https://nesc10.github.io/flow-atlas/status.json)，用 XPH、XLB 和 SPY 的文件判断收盘、权重或成分股核验日期是否更新。有新数据才完整采集，核对 27 只基金的六个交易日，并用 [SPY 持仓](https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-spy.xlsx)逐一核验成分股。若部分持仓暂用上个交易日的权重，页面标记 **Prelim**。持仓到齐后自动重算。定时检查没有变化时跳过部署，核验失败时保留上一版。

[本地服务](../scripts/serve.ts)在启动时及之后每 30 分钟检查一次。持仓已齐时，等到下一个工作日收盘再访问发行方。要更新本地成分股，请先停掉服务，从[本地运行](../README.zh-CN.md#本地运行)的 `npm run members` 开始依次执行后续命令。

## 数据来源

成分股与分类取自维基百科贡献者维护的[标普 500 公司清单](https://en.wikipedia.org/wiki/List_of_S%26P_500_companies)，提取并转换后的数据遵循 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。上下游关系来自[美国经济分析局 2017 年投入产出使用表](https://apps.bea.gov/industry/xls/io-annual/Use_SUT_Framework_2017_DET.xlsx)，反映全美行业平均投入关系，无法证明两家具体公司存在供货合同。

代码采用 [Apache-2.0](../LICENSE)。原始基金文件与本地快照不上传，在线地图只发布保留四位有效数字的汇总估算和日期。第三方数据适用各自的条款，使用前请查阅 [State Street 条款](https://www.ssga.com/us/en/footer/terms-and-conditions)。

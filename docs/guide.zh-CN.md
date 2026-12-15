# Flow Atlas 使用参考

[English](guide.md) · [中文 README](../README.zh-CN.md) · [在线 Demo](https://nesc10.github.io/flow-atlas/)

## 本地 JSON API

按[本地运行](../README.zh-CN.md#本地运行)启动服务后，打开 [API 索引](http://127.0.0.1:8732/api/v1)，或点击图中日期并选择 **查看 JSON**。接口仅监听本机，支持 `GET` 和 `HEAD`，无需密钥。GitHub Pages 只提供静态汇总图。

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
| [标普 500 产业链](http://127.0.0.1:8732/api/v1/supply?level=sector) | 全部 11 个板块及按 2017 年投入金额选出的跨板块供应方与采购方 |
| [材料板块产业链](http://127.0.0.1:8732/api/v1/supply?sector=Materials) | 板块内各细分行业按 2017 年投入占比选出的上下游关系 |
| [钢铁产业链](http://127.0.0.1:8732/api/v1/supply?industry=Steel) | 直接供应商、采购方、历史投入占比及 ETF 估算 |
| [ETF 快照](http://127.0.0.1:8732/api/v1/snapshot) | 各基金匹配到的持仓权重和最近六次收盘记录 |

### 查询参数

`/api/v1/flows` 的 `level` 可选 `sector`、`industry`、`company`，默认按板块汇总。按 `industry` 筛选时默认返回行业，按 `ticker` 筛选时返回公司。同一公司的多类股票合并计算。筛选值使用英文全名或股票代码，忽略大小写，空格和 `&` 需进行 URL 编码。

`/api/v1/supply` 可选三种范围，每次指定一种。用 `level=sector` 看整个指数，用 `sector=Materials` 看板块，用 `industry=Steel` 看细分行业。前两种查询的每行包含 `suppliers` 和 `buyers`，每侧最多三项。`supplier` 和 `buyer` 保留对应列表的第一项，列表为空时为 `null`。单个行业的 v1 接口沿用每侧最多五项、双向关系优先保留上游的取样规则。图谱中的完整列表不受该接口限制。

本地 API 保留两个可供复核的历史字段。`inputUsdMillions` 为投入金额，单位为百万美元，`inputShareOfBuyerOutput` 为投入占采购方总产出的比例。两者均对应 `year: 2017`，与所选交易周期无关，地图中不显示这些数值。`window` 仅影响 ETF 估算值 `flowUsd`。ETF 数据过期后仍可查历史关系。行业缺少对应的生产活动时，`activity` 为 `null`，上下游列表为空。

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

点击净额或日期，可查看当前范围内流入和流出最多的板块、行业或公司。

[估算程序](../src/flows.ts)默认对 11 只板块 ETF 和 16 只行业 ETF 分别计算「流通份额日变化 × 当日收盘净值 × 持仓权重」，再按公司、行业或板块汇总。五日估算将每日份额变化乘以当日净值，统一使用最新匹配的持仓权重。现金和未匹配资产不参与分配。

数据按[纽交所收盘时间](https://www.nyse.com/markets/hours-calendars)归属交易日，已纳入截至 2028 年公布的提前收盘日。[ETF 申赎可能以实物完成](https://www.ici.org/faqs/faqs_etfs)，这些估算无法还原个股实际交易、盘中资金去向或全市场净流量。股价涨跌和成交量不参与计算。

**供应链** 中的等宽蓝线依据美国经济分析局 2017 年投入产出表，从上游指向下游。这些历史关系无法证明当前的采购情况或具体公司之间的供货合同。所选日期仅适用于节点上的 ETF 资金流估算，切换周期会更新节点颜色、金额和总览中心列顺序。

[图谱](../src/network.ts)默认显示每个中心节点的前三个上游和前三个下游。指数总览按 2017 年跨板块投入金额筛选，每种生产活动只计一次，并排除跨板块归属不清的活动。API 中板块投入占比的分母为采购板块已映射活动的总产出。细分行业按当年投入占采购方总产出的比例筛选。

悬浮在节点上可高亮直接相连的路径，点击任一节点可查看全部已映射的上下游。蓝点标记该节点每侧的前三项。同一对象在同一方向只列一次，双向关系会分别列在两侧。点击「查看细分行业」进入板块，点击「查看行业图谱」聚焦单个行业。选择行业中心节点后，可从「行业详情」查看历史直接投入清单。

## ETF 配置

在 [config/etfs.yaml](../config/etfs.yaml) 中修改 State Street 样本。板块基金填入 `sectors`，行业基金填入 `industries`，代码不能重复。板块基金匹配到标普 500 成分股的持仓权重须超过 95%。从清单中选择 `probes.nav` 和 `probes.holdings`，分别用于检查净值与份额、持仓是否更新。新增基金须使用相同格式的 State Street 数据文件。

修改后停止本地服务，依次运行 `npm run refresh`、`npm run build` 和 `npm run start`。发布在线版前会检查样本是否覆盖标普 500 的全部公司。

## 更新机制

[GitHub Actions](../.github/workflows/pages.yml) 按纽约当地时间每周定时检查 11 次，自动适应夏令时。周二至周六 02:07 检查净值与份额，周一至周六 09:37 核对持仓并补查缺失数据。周一上午保留一次检查，用于补齐上周五延迟发布的数据。错过检查的文件等到下一次再处理，[GitHub 也可能延迟执行](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)。

以 2026 年 12 月 14 日收盘为例，27 只 ETF 的[净值与份额文件](https://www.ssga.com/us/en/individual/library-content/products/fund-data/etfs/us/navhist-us-en-xph.xlsx)最后修改时间落在次日 01:31 至 01:52，[持仓文件](https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-xlb.xlsx)落在 06:11 至 09:21。这是单批文件的观察结果，无法据此确定首次公开时间。

[检查程序](../scripts/updates.ts)先对照[线上快照日期](https://nesc10.github.io/flow-atlas/status.json)，默认用 XPH、XLB 和 SPY 的文件判断收盘、权重或成分股核验日期是否更新。有新数据才完整采集，核对清单中所有基金的六个交易日，并用 [SPY 持仓](https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-spy.xlsx)逐一核验成分股。若部分持仓暂用上个交易日的权重，页面标记为「初估」。持仓到齐后自动重算。定时检查没有变化时跳过部署，核验失败时保留上一版。

[本地服务](../scripts/serve.ts)在启动时及之后每 30 分钟检查一次。持仓已齐时，等到下一个工作日收盘再访问发行方。要更新本地成分股，请先停掉服务，从[本地运行](../README.zh-CN.md#本地运行)的 `npm run members` 开始依次执行后续命令。

## 数据来源

成分股与分类取自维基百科贡献者维护的[标普 500 公司清单](https://en.wikipedia.org/wiki/List_of_S%26P_500_companies)，提取并转换后的数据遵循 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。上下游关系来自[美国经济分析局 2017 年投入产出使用表](https://apps.bea.gov/industry/xls/io-annual/Use_SUT_Framework_2017_DET.xlsx)，反映全美行业平均投入关系，无法证明两家具体公司存在供货合同。

代码采用 [Apache-2.0](../LICENSE)。原始基金文件与本地快照不上传，在线地图只发布保留四位有效数字的汇总估算、基金代码和日期。第三方数据适用各自的条款，使用前请查阅 [State Street 条款](https://www.ssga.com/us/en/footer/terms-and-conditions)。

export let chinese=false;
export function setLanguage(zh:boolean){chinese=zh;}
export const t=(en:string,zh:string)=>chinese?zh:en;

// Keep GICS names as stable lookup keys. Only display labels are localized.
const labels:Record<string,string>={
  'Information Technology':'信息技术','Consumer Staples':'必需消费','Consumer Discretionary':'可选消费',
  'Health Care':'医疗健康','Real Estate':'房地产','Communication Services':'通信服务',
  Financials:'金融',Energy:'能源',Industrials:'工业',Materials:'材料',Utilities:'公用事业',
  Inflow:'流入',Outflow:'流出',Unchanged:'持平','No data':'无数据',
  'ETF flows':'ETF 资金流','Supply chain':'供应链',Funds:'基金',Sectors:'板块',Industries:'细分行业',
  Industry:'细分行业',Companies:'公司','Top industry':'变动最大行业','Top company':'变动最大公司',
  Suppliers:'上游供应方',Buyers:'下游采购方',
  Advertising:'广告','Aerospace & Defense':'航空航天与国防','Agricultural & Farm Machinery':'农业机械',
  'Agricultural Products & Services':'农产品与服务','Air Freight & Logistics':'航空货运与物流',
  'Apparel Retail':'服装零售','Apparel, Accessories & Luxury Goods':'服饰与奢侈品',
  'Application Software':'应用软件','Asset Management & Custody Banks':'资产管理与托管银行',
  'Automobile Manufacturers':'汽车制造','Automotive Parts & Equipment':'汽车零部件与设备','Automotive Retail':'汽车零售',
  Biotechnology:'生物科技',Broadcasting:'广播电视','Broadline Retail':'综合零售','Building Products':'建筑产品',
  'Cable & Satellite':'有线与卫星电视','Cargo Ground Transportation':'陆路货运','Casinos & Gaming':'博彩娱乐',
  'Commercial & Residential Mortgage Finance':'商业与住宅抵押贷款','Commodity Chemicals':'基础化工',
  'Communications Equipment':'通信设备','Computer & Electronics Retail':'电脑与电子产品零售',
  'Construction & Engineering':'建筑工程','Construction Machinery & Heavy Transportation Equipment':'工程机械与重型运输设备',
  'Construction Materials':'建筑材料','Consumer Electronics':'消费电子','Consumer Finance':'消费金融',
  'Consumer Staples Merchandise Retail':'必需品零售',Copper:'铜','Data Center REITs':'数据中心 REITs',
  'Data Processing & Outsourced Services':'数据处理与外包','Distillers & Vintners':'烈酒与葡萄酒',
  Distributors:'分销商','Diversified Banks':'综合银行','Diversified Support Services':'综合支持服务',
  'Electric Utilities':'电力公用事业','Electrical Components & Equipment':'电气元件与设备',
  'Electronic Components':'电子元件','Electronic Equipment & Instruments':'电子设备与仪器',
  'Electronic Manufacturing Services':'电子制造服务','Environmental & Facilities Services':'环境与设施服务',
  'Fertilizers & Agricultural Chemicals':'化肥与农用化学品','Financial Exchanges & Data':'金融交易所与数据',
  'Food Distributors':'食品分销','Food Retail':'食品零售',Footwear:'鞋类','Gas Utilities':'燃气公用事业',Gold:'黄金',
  'Health Care Distributors':'医疗分销','Health Care Equipment':'医疗设备','Health Care Facilities':'医疗机构',
  'Health Care REITs':'医疗地产 REITs','Health Care Services':'医疗服务','Health Care Supplies':'医疗用品',
  'Health Care Technology':'医疗科技','Heavy Electrical Equipment':'重型电气设备',
  'Home Improvement Retail':'家装零售',Homebuilding:'住宅建造','Homefurnishing Retail':'家居零售',
  'Hotel & Resort REITs':'酒店与度假村 REITs','Hotels, Resorts & Cruise Lines':'酒店、度假村与邮轮',
  'Household Appliances':'家用电器','Household Products':'家庭日用品','Human Resource & Employment Services':'人力资源与招聘',
  'IT Consulting & Other Services':'IT 咨询与服务','Independent Power Producers & Energy Traders':'独立发电与能源交易',
  'Industrial Conglomerates':'综合工业','Industrial Gases':'工业气体',
  'Industrial Machinery & Supplies & Components':'工业机械与零部件','Industrial REITs':'工业地产 REITs',
  'Insurance Brokers':'保险经纪','Integrated Oil & Gas':'综合油气','Integrated Telecommunication Services':'综合电信',
  'Interactive Home Entertainment':'互动娱乐','Interactive Media & Services':'互动媒体与服务',
  'Internet Services & Infrastructure':'互联网服务与基础设施','Investment Banking & Brokerage':'投资银行与经纪',
  'Leisure Products':'休闲用品','Life & Health Insurance':'人寿与健康保险','Life Sciences Tools & Services':'生命科学工具与服务',
  'Managed Health Care':'管理式医疗','Metal, Glass & Plastic Containers':'金属、玻璃与塑料容器',
  'Movies & Entertainment':'影视娱乐','Multi-Family Residential REITs':'公寓住宅 REITs',
  'Multi-Sector Holdings':'多元控股','Multi-Utilities':'综合公用事业','Multi-line Insurance':'综合保险',
  'Office REITs':'办公楼 REITs','Oil & Gas Equipment & Services':'油气设备与服务',
  'Oil & Gas Exploration & Production':'油气勘探与开采','Oil & Gas Refining & Marketing':'炼油与销售',
  'Oil & Gas Storage & Transportation':'油气储运','Other Specialized REITs':'其他专业 REITs',
  'Other Specialty Retail':'其他专营零售','Packaged Foods & Meats':'包装食品与肉类',
  'Paper & Plastic Packaging Products & Materials':'纸塑包装材料','Passenger Airlines':'客运航空',
  'Passenger Ground Transportation':'陆路客运','Personal Care Products':'个人护理',Pharmaceuticals:'制药',
  'Property & Casualty Insurance':'财产与意外险',Publishing:'出版','Rail Transportation':'铁路运输',
  'Real Estate Services':'房地产服务','Regional Banks':'区域银行',Reinsurance:'再保险',
  'Research & Consulting Services':'研究与咨询',Restaurants:'餐饮','Retail REITs':'零售地产 REITs',
  'Self-Storage REITs':'自助仓储 REITs','Semiconductor Materials & Equipment':'半导体材料与设备',
  Semiconductors:'半导体','Single-Family Residential REITs':'独栋住宅 REITs',
  'Soft Drinks & Non-alcoholic Beverages':'软饮料与无酒精饮品','Specialized Consumer Services':'专业消费服务',
  'Specialty Chemicals':'特种化学品',Steel:'钢铁','Systems Software':'系统软件','Technology Distributors':'科技产品分销',
  'Technology Hardware, Storage & Peripherals':'硬件、存储与外设','Telecom Tower REITs':'通信塔 REITs',
  'Timber REITs':'林地 REITs',Tobacco:'烟草','Trading Companies & Distributors':'贸易与分销',
  'Transaction & Payment Processing Services':'交易与支付处理','Water Utilities':'水务',
  'Wireless Telecommunication Services':'无线通信服务'
};
export const zhName=(id:string)=>Object.hasOwn(labels,id)?labels[id]:id;
export const label=(id:string,short=id)=>chinese?zhName(id):short;
export function dateLabel(end?:string,start?:string){
  if(!end)return t('Unavailable','暂无数据');
  const date=(s:string)=>new Date(s+'T12:00:00Z');
  const fmt=new Intl.DateTimeFormat(t('en-GB','zh-CN'),{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
  return start&&start!==end?fmt.formatRange(date(start),date(end)):fmt.format(date(end));
}

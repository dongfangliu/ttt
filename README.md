# g1-acq 自托管版（Shadowrocket / 小火箭）

把 [Dgkncn/g1-acq-plus](https://github.com/Dgkncn/g1-acq-plus) 的 v8 模块 + `g1-acq.js` 搬到自己仓库，固定住当前能用的两个土区三折 30TB 商品号，不受上游后续改动影响。

- 30TB（Google One App 通道）：`com.google.one.30tb.m`
- 30TB（Google App 彩色 G 图标通道）：`com.google.GoogleMobile.30tb.m`
- Ultra 5x（20TB）：`g1.ios.20tb.m.v2` → `g1.ios.20tb.m`

## 安装

小火箭 → 配置 → 模块 → 右上角 `+` → 从 URL 填入：

```
https://raw.githubusercontent.com/dongfangliu/ttt/main/g1-acq-local.sgmodule
```

前置条件：

1. 打开「HTTPS 解密」，安装并信任证书（`one.google.com` 必须被 MITM，否则拿不到 body）；
2. iPhone 的 App Store 已登录**土区 Apple ID**（这两个号是 TR 定价，账号区不对会直接报错或显示原价）。

## 两个 30TB 号怎么切换

`g1-acq.js` 顶部第 446 行：

```js
var FORCE_CLIENT = "";   // "" = 自动识别 | "GoogleOne" | "GoogleMobile"
```

| 值 | 行为 |
| --- | --- |
| `""`（默认） | 按 User-Agent 自动识别：`GSA/`、`GoogleMobile`、`utm_source=gsa` → `com.google.GoogleMobile.30tb.m`；`GoogleOne`、`com.google.one`、`utm_source=g1` → `com.google.one.30tb.m`；识别不出回落 `com.google.one.30tb.m` |
| `"GoogleOne"` | 30TB 一律 `com.google.one.30tb.m` |
| `"GoogleMobile"` | 30TB 一律 `com.google.GoogleMobile.30tb.m` |

改动后 commit + push，在小火箭模块页**左滑更新模块**（或删掉重装），因为 raw 有 CDN 缓存，通常 1～5 分钟生效。生效后日志里会出现：

```
[g1-acq] FORCE_CLIENT=GoogleMobile (detected=GoogleOne)
```

`detected=` 是 UA 识别结果，`FORCE_CLIENT` 是最终采用值——两者不一致时以 `FORCE_CLIENT` 为准。

> 注意：如果之前在 `https://one.google.com/g1-sku-report` 应用过模板（即存了自定义规则），会以自定义规则为准，`FORCE_CLIENT` 不参与。点面板里的「恢复默认映射」即可回到本文件逻辑。

## 文件

| 文件 | 说明 |
| --- | --- |
| `g1-acq-local.sgmodule` | 模块本体，小火箭直接导入 |
| `g1-acq.js` | 改写脚本（本地版，含 `FORCE_CLIENT`） |
| `g1-sku-report.js` | 面板脚本（`https://one.google.com/g1-sku-report`） |
| `test-force-client.js` | 本地仿真自测，`node test-force-client.js` |

## 自测

不装手机也能验证逻辑：伪造 `$request` / `$response` / `$persistentStore`，直接在 Node 里跑真实改写代码。

```
$ node test-force-client.js
PASS 默认态 + Google One App UA      -> com.google.one.30tb.m
PASS 默认态 + Google App UA          -> com.google.GoogleMobile.30tb.m（自动切换）
PASS 默认态 + 识别不出的 UA          -> com.google.one.30tb.m（回落）
PASS FORCE_CLIENT="GoogleMobile"     -> com.google.GoogleMobile.30tb.m
PASS FORCE_CLIENT="GoogleOne"        -> com.google.one.30tb.m

5/5 passed
```

## 排错

| 现象 | 原因 / 处理 |
| --- | --- |
| 页面完全没变化 | MITM 没生效：证书未信任、`one.google.com` 未走解密、或被直连规则命中 |
| 日志有 `hits=0` | 当前页面不属于改写端点（脚本只处理 `/ai`、`/plans`、`/subscribe`、`/upsell`、`/about/plans`） |
| 弹「购买交易未完成」 | 该商品号在当前地区/账号已下架，换另一个 `FORCE_CLIENT` 或面板里的 `tr-ultra-dual` 再试 |
| 换 App 后还是旧价格 | Google 系 App 把方案页 JSON 缓存在内存，后台彻底划掉再进 |

## 免责声明

仅供学习与协议分析，改的是本地响应体，不涉及服务端。订阅/试用以 Apple 收银台实际显示为准；促销到期前请自行在「订阅管理」取消自动续费。

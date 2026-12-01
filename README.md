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

`g1-acq.js` 顶部两个开关（`g1-sku-report.js` 里有一份完全相同的副本，改一处必须两处一起改，否则面板显示的「默认映射」会和实际改写不一致）：

```js
var G1_FORCE_CLIENT = "GoogleMobile";  // "GoogleMobile" | "GoogleOne" | ""（按 UA 自动识别）
var G1_DUAL_MOUNT   = true;            // true = 双槽位同页双挂 | false = 只挂主槽位
```

### 默认行为（`GoogleMobile` + `true`）

| App 里的按钮 | 源商品号 | 改写目标 |
| --- | --- | --- |
| Ultra 20x (30TB) | `g1.ios.30tb.ai.pro.m`、`g1.ios.30tb.m` | `com.google.GoogleMobile.30tb.m` |
| Pro 5TB 按月 | `g1.ios.2tb.ai.m` | `com.google.one.30tb.m` |
| Ultra 5x (20TB) | `g1.ios.20tb.m.v2` | `g1.ios.20tb.m` |

一页连点两个按钮就能分别弹两个 30TB 号的收银台，不用来回切模板。**双挂模式下 UA 自动切换是关掉的**——否则 Google App 里会把第二个槽位也折成同一个号，双挂就白挂了。

### 四种组合

| `G1_FORCE_CLIENT` | `G1_DUAL_MOUNT` | 结果 |
| --- | --- | --- |
| `"GoogleMobile"`（默认） | `true`（默认） | 主 = `GoogleMobile.30tb.m`，副 = `one.30tb.m` |
| `"GoogleMobile"` | `false` | 只挂 `GoogleMobile.30tb.m` |
| `"GoogleOne"` | `true` | 主 = `one.30tb.m`，副 = `GoogleMobile.30tb.m` |
| `"GoogleOne"` | `false` | 只挂 `one.30tb.m` |
| `""` | `false` | 上游原版行为：按 UA 自动切换，识别不出回落 `one.30tb.m` |
| `""` | `true` | 主 = `one.30tb.m`，副 = `GoogleMobile.30tb.m`，UA 不参与 |

改动后 commit + push，在小火箭模块页**左滑更新模块**（或删掉重装）。raw 有 CDN 缓存，通常 1～5 分钟生效。生效后日志会打出当前档位：

```
[g1-acq] g1-acq-v9.7.2-local profile=GoogleMobile+dual primary=com.google.GoogleMobile.30tb.m secondary=com.google.one.30tb.m mappingStatus=default client=GoogleMobile
[g1-acq] g1.ios.30tb.ai.pro.m -> com.google.GoogleMobile.30tb.m x3
[g1-acq] g1.ios.2tb.ai.m -> com.google.one.30tb.m x1
```

> 注意：如果之前在 `https://one.google.com/g1-sku-report` 应用过模板（即存了自定义规则），会以自定义规则为准，这两个开关不参与。点面板里的「恢复默认映射」即可回到本仓库的默认映射。

## 文件

| 文件 | 说明 |
| --- | --- |
| `g1-acq-local.sgmodule` | 模块本体，小火箭直接导入 |
| `g1-acq.js` | 改写脚本（含 `G1_FORCE_CLIENT` / `G1_DUAL_MOUNT`） |
| `g1-sku-report.js` | 面板脚本（`https://one.google.com/g1-sku-report`），开关副本必须与上面一致 |
| `test-force-client.js` | 本地仿真自测，`node test-force-client.js` |

## 自测

不装手机也能验证逻辑：伪造 `$request` / `$response` / `$persistentStore`，直接在 Node 里跑真实改写代码，断言的是「一页四个槽位分别被改成了什么」。

```
$ node test-force-client.js
PASS 默认配置 + One App UA（主 GoogleMobile / 副 One / 20TB 保留）
PASS 默认配置 + Google App UA（双挂不被 UA 折叠）
PASS FORCE_CLIENT="GoogleOne" + 双挂（主副互换）
PASS FORCE_CLIENT="GoogleMobile" + 关双挂（只挂主槽位）
PASS 自动识别("") + 关双挂 + Google App UA（原版 UA 切换仍生效）
PASS 自动识别("") + 关双挂 + 认不出的 UA（回落 One）

6/6 passed
```

## 排错

| 现象 | 原因 / 处理 |
| --- | --- |
| 页面完全没变化 | MITM 没生效：证书未信任、`one.google.com` 未走解密、或被直连规则命中 |
| 日志有 `hits=0` | 当前页面不属于改写端点（脚本只处理 `/ai`、`/plans`、`/subscribe`、`/upsell`、`/about/plans`） |
| 弹「购买交易未完成」 | 该商品号在当前地区/账号已下架：把 `G1_FORCE_CLIENT` 换成另一个再更新模块，或点面板里另一个模板 |
| 两个按钮弹出来是同一个号 | 多半是 `G1_DUAL_MOUNT` 被关掉了，或者面板里存了自定义规则（自定义优先，点「恢复默认映射」） |
| 副槽位没出现（日志里没有 `g1.ios.2tb.ai.m` 的命中） | 该账号/地区的方案页没有「Pro 5TB 按月」这一档，副槽位自然挂不上；把 `G1_FORCE_CLIENT` 换成 `"GoogleOne"` 单独测号即可 |
| 换 App 后还是旧价格 | Google 系 App 把方案页 JSON 缓存在内存，后台彻底划掉再进 |

## 免责声明

仅供学习与协议分析，改的是本地响应体，不涉及服务端。订阅/试用以 Apple 收银台实际显示为准；促销到期前请自行在「订阅管理」取消自动续费。

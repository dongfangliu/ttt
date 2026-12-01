/* 本地自测：不需要装到手机上，直接在 Node 里跑 g1-acq.js 的改写逻辑。
 * 用法：node test-force-client.js
 * 覆盖：默认配置（GoogleMobile 主 + One 副 双挂）、强制单通道、关掉双挂、自动识别回落。
 */
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "g1-acq.js");
const source = fs.readFileSync(SRC, "utf8");

// 一个页面里同时出现：主 30TB 槽位、副槽位(Pro 5TB 按月)、20TB 槽位、一个不该被改的无关商品
const BODY = JSON.stringify({
  plans: [
    { id: "g1.ios.30tb.ai.pro.m" },
    { id: "g1.ios.2tb.ai.m" },
    { id: "g1.ios.20tb.m.v2" },
    { id: "g1.ios.100gb.m" }
  ]
});

function run({ forceClient, dualMount, userAgent, url = "https://one.google.com/plans?x=1" }) {
  let patched = source;
  if (typeof forceClient === "string") {
    patched = patched.replace('var G1_FORCE_CLIENT = "GoogleMobile";', `var G1_FORCE_CLIENT = ${JSON.stringify(forceClient)};`);
  }
  if (typeof dualMount === "boolean") {
    patched = patched.replace("var G1_DUAL_MOUNT = true;", `var G1_DUAL_MOUNT = ${dualMount};`);
  }
  const store = {};
  const logs = [];
  let doneArg;
  const sandbox = {
    $request: { url, headers: userAgent ? { "User-Agent": userAgent } : {} },
    $response: { body: BODY, status: 200, headers: {} },
    $persistentStore: { read: (k) => (k in store ? store[k] : null), write: (v, k) => { store[k] = v; return true; } },
    $done: (arg) => { doneArg = arg; },
    console: { log: (m) => logs.push(String(m)) }
  };
  new Function(...Object.keys(sandbox), patched)(...Object.values(sandbox));
  const out = doneArg && doneArg.body ? doneArg.body : "";
  const ids = [...out.matchAll(/"((?:g1|com\.google)\.[^"]+)"/g)].map((m) => m[1]);
  return { ids, logs, rewritten: Boolean(doneArg && doneArg.body) };
}

const ONE = "com.google.one.30tb.m";
const MOBILE = "com.google.GoogleMobile.30tb.m";
const UA_ONE = "GoogleOne/1.0 (iPhone; iOS 17.5)";
const UA_GSA = "GSA/250.0 (iPhone; iOS 17.5)";

const cases = [
  {
    name: "默认配置 + One App UA（主 GoogleMobile / 副 One / 20TB 保留）",
    args: { forceClient: null, dualMount: null, userAgent: UA_ONE },
    expect: [MOBILE, ONE, "g1.ios.20tb.m", "g1.ios.100gb.m"]
  },
  {
    name: "默认配置 + Google App UA（双挂不被 UA 折叠）",
    args: { forceClient: null, dualMount: null, userAgent: UA_GSA },
    expect: [MOBILE, ONE, "g1.ios.20tb.m", "g1.ios.100gb.m"]
  },
  {
    name: 'FORCE_CLIENT="GoogleOne" + 双挂（主副互换）',
    args: { forceClient: "GoogleOne", dualMount: null, userAgent: UA_ONE },
    expect: [ONE, MOBILE, "g1.ios.20tb.m", "g1.ios.100gb.m"]
  },
  {
    name: 'FORCE_CLIENT="GoogleMobile" + 关双挂（只挂主槽位）',
    args: { forceClient: "GoogleMobile", dualMount: false, userAgent: UA_ONE },
    expect: [MOBILE, "g1.ios.2tb.ai.m", "g1.ios.20tb.m", "g1.ios.100gb.m"]
  },
  {
    name: '自动识别("") + 关双挂 + Google App UA（原版 UA 切换仍生效）',
    args: { forceClient: "", dualMount: false, userAgent: UA_GSA },
    expect: [MOBILE, "g1.ios.2tb.ai.m", "g1.ios.20tb.m", "g1.ios.100gb.m"]
  },
  {
    name: '自动识别("") + 关双挂 + 认不出的 UA（回落 One）',
    args: { forceClient: "", dualMount: false, userAgent: "Mozilla/5.0 (iPhone)" },
    expect: [ONE, "g1.ios.2tb.ai.m", "g1.ios.20tb.m", "g1.ios.100gb.m"]
  }
];

let failed = 0;
for (const c of cases) {
  const r = run(c.args);
  const ok = r.rewritten && JSON.stringify(r.ids) === JSON.stringify(c.expect);
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}`);
  if (!ok) {
    console.log(`      expect=${c.expect.join(", ")}`);
    console.log(`      got   =${r.ids.join(", ") || "(未改写)"}`);
  }
  const prof = r.logs.find((l) => l.includes("profile="));
  if (prof) console.log(`      log   =${prof.replace(/^\[g1-acq\]\s*/, "")}`);
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exit(failed ? 1 : 0);

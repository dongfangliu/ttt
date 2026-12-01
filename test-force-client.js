/* 本地自测：不需要装到手机上，直接在 Node 里跑 g1-acq.js 的改写逻辑。
 * 用法：node test-force-client.js
 * 目的：验证 FORCE_CLIENT 三档行为 + 默认自动识别，以及两个 30TB SKU 都能被正确换出来。
 */
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "g1-acq.js");
const source = fs.readFileSync(SRC, "utf8");

const BODY = JSON.stringify({
  plans: [
    { id: "g1.ios.30tb.ai.pro.m", price: "TR" },
    { id: "g1.ios.20tb.m.v2", price: "TR" }
  ]
});

function run({ forceClient, userAgent, url }) {
  let patched = source;
  if (typeof forceClient === "string") {
    patched = patched.replace('var FORCE_CLIENT = "";', `var FORCE_CLIENT = ${JSON.stringify(forceClient)};`);
  }
  const store = {};
  const logs = [];
  let doneArg;
  const sandbox = {
    $request: { url, headers: userAgent ? { "User-Agent": userAgent } : {} },
    $response: { body: BODY, status: 200, headers: {} },
    $persistentStore: {
      read: (k) => (k in store ? store[k] : null),
      write: (v, k) => { store[k] = v; return true; }
    },
    $done: (arg) => { doneArg = arg; },
    console: { log: (m) => logs.push(String(m)) }
  };
  const fn = new Function(...Object.keys(sandbox), patched);
  fn(...Object.values(sandbox));
  const out = doneArg && doneArg.body ? doneArg.body : "";
  const ids = [...out.matchAll(/"(g1\.[^"]+|com\.google\.[^"]+)"/g)].map((m) => m[1]);
  return { ids, logs, rewritten: Boolean(doneArg && doneArg.body) };
}

const URL_PLANS = "https://one.google.com/plans?x=1";
const cases = [
  {
    name: '默认态 + Google One App UA（应出 com.google.one.30tb.m）',
    args: { forceClient: null, userAgent: "GoogleOne/1.0 (iPhone; iOS 17.5)", url: URL_PLANS },
    expect: "com.google.one.30tb.m"
  },
  {
    name: '默认态 + Google App UA（应自动切成 com.google.GoogleMobile.30tb.m）',
    args: { forceClient: null, userAgent: "GSA/250.0 (iPhone; iOS 17.5)", url: URL_PLANS },
    expect: "com.google.GoogleMobile.30tb.m"
  },
  {
    name: '默认态 + 识别不出的 UA（应回落到 com.google.one.30tb.m）',
    args: { forceClient: null, userAgent: "Mozilla/5.0 (iPhone)", url: URL_PLANS },
    expect: "com.google.one.30tb.m"
  },
  {
    name: 'FORCE_CLIENT="GoogleMobile" + One App UA（强制成 GoogleMobile）',
    args: { forceClient: "GoogleMobile", userAgent: "GoogleOne/1.0 (iPhone; iOS 17.5)", url: URL_PLANS },
    expect: "com.google.GoogleMobile.30tb.m"
  },
  {
    name: 'FORCE_CLIENT="GoogleOne" + Google App UA（强制回 One 通道）',
    args: { forceClient: "GoogleOne", userAgent: "GSA/250.0 (iPhone; iOS 17.5)", url: URL_PLANS },
    expect: "com.google.one.30tb.m"
  }
];

let failed = 0;
for (const c of cases) {
  const r = run(c.args);
  const ok = r.rewritten && r.ids.includes(c.expect);
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}`);
  console.log(`      expect=${c.expect}`);
  console.log(`      got   =${r.ids.join(", ") || "(未改写)"}`);
  const force = r.logs.find((l) => l.includes("FORCE_CLIENT"));
  if (force) console.log(`      log   =${force}`);
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exit(failed ? 1 : 0);

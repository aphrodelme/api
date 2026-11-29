#!/usr/bin/env node
// A merchant's payment address and the x402 terms to charge with it, then the data catalog. Free, no key.
//   node examples/merchant-and-data.mjs 0xMERCHANT_WALLET
const API = process.env.APHRODEL_API_URL ?? "https://api.aphrodel.me";
const merchant = process.argv[2];
if (!/^0x[0-9a-fA-F]{40}$/.test(merchant ?? "")) throw new Error("usage: node examples/merchant-and-data.mjs 0xMERCHANT_WALLET");
const get = async (path) => {
  const r = await fetch(`${API}${path}`);
  const body = await r.json();
  if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
  return body;
};

const [m, supported] = await Promise.all([get(`/v1/merchants/${merchant}`), get("/v1/x402/supported")]);
const kind = supported.kinds[0];
console.log(`payment address ${m.splitter} (${m.created ? "taking payments" : "created on the first setup transaction"}), fee ${m.feeBps / 100}%`);
console.log("an x402 price for one request of 0.01 USDG:");
console.log(JSON.stringify({ scheme: kind.scheme, network: kind.network, asset: kind.asset, amount: "10000", payTo: m.splitter, maxTimeoutSeconds: 300, extra: kind.extra }, null, 2));

const data = await get("/v1/data");
console.log(`\n${data.datasets.length} datasets: ${data.datasets.map((d) => d.id).join(", ")}`);
const providers = await get("/v1/data/providers");
console.log(`${providers.providers.length} data providers listed, ${providers.feeBps / 100}% fee`);

#!/usr/bin/env node
// What Robinhood Chain records for a paying address, read through the Aphrodel API. Free, no key.
//   node examples/read-payer.mjs 0xPAYING_ADDRESS
const API = process.env.APHRODEL_API_URL ?? "https://api.aphrodel.me";
const payer = process.argv[2];
if (!/^0x[0-9a-fA-F]{40}$/.test(payer ?? "")) throw new Error("usage: node examples/read-payer.mjs 0xPAYING_ADDRESS");

const r = await fetch(`${API}/v1/signers/${payer}`);
const v = await r.json();
if (!r.ok) throw new Error(v.error ?? `HTTP ${r.status}`);
if (!v.bound) {
  console.log(`${payer} pays for no Aphrodel agent session.`);
} else {
  const status = ["none", "active", "paused", "revoked", "expired"][Number(v.status)] ?? v.status;
  console.log(`${payer} pays for agent #${v.agentId} from ${v.account}, session ${status}.`);
  for (const c of v.caps ?? []) console.log(`  ${c.token}: per payment ${c.perTx}, per day ${c.perDay}, float ceiling ${c.floatMax}, spent today ${c.spentToday}`);
}

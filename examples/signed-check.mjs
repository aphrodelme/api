#!/usr/bin/env node
// A signed payer check: the reading of a paying address, signed by Aphrodel's check signer (EIP-712). Uses an API key
// from Dashboard, Credits on aphrodel.me; the first 1,000 checks each month are included.
//   APHRODEL_API_KEY=aph_... node examples/signed-check.mjs 0xPAYING_ADDRESS
// The SDK's checkPayment() also verifies the signature against the check signer the attestor names on chain.
const API = process.env.APHRODEL_API_URL ?? "https://api.aphrodel.me";
const key = process.env.APHRODEL_API_KEY;
const payer = process.argv[2];
if (!key) throw new Error("set APHRODEL_API_KEY");
if (!/^0x[0-9a-fA-F]{40}$/.test(payer ?? "")) throw new Error("usage: node examples/signed-check.mjs 0xPAYING_ADDRESS");

const r = await fetch(`${API}/v1/check/by-signer/${payer}`, { headers: { authorization: `Bearer ${key}` } });
const body = await r.json();
if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
const { result, signature, checkSigner, domain } = body;
console.log(`agent #${result.agentId} on ${result.account}, status ${result.status}, verified ${result.verified}`);
console.log(`valid until ${new Date(Number(result.validUntil) * 1000).toISOString()}`);
console.log(`signed by ${checkSigner} in "${domain.name}" v${domain.version} (chain ${domain.chainId}): ${signature.slice(0, 18)}…`);

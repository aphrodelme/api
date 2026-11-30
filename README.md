# Aphrodel API

The public HTTP API of [Aphrodel](https://aphrodel.me) at **`https://api.aphrodel.me`**: payer readings and signed
payer checks, credit packs over x402, the x402 facilitator for merchants, and signed data on Robinhood Chain activity.

All amounts are strings in base units. USDG has 6 decimals, so `"1000000"` is 1 USDG. Addresses are checksummed or
lowercase hex. Errors answer `{ "error": "..." }` with a 4xx status.

## Examples (no dependencies, Node 18+)

```bash
node examples/read-payer.mjs 0xPAYING_ADDRESS                                # free: what the chain records for a payer
APHRODEL_API_KEY=aph_... node examples/signed-check.mjs 0xPAYING_ADDRESS     # a signed payer check
node examples/merchant-and-data.mjs 0xMERCHANT_WALLET                        # payment address, x402 terms, data catalog
```

## Payers and agents

| Route | Key | Returns |
| :--- | :--- | :--- |
| `GET /v1/signers/:address` | none | The reading of a paying address straight from `AphrodelLens`: account, agent, session status, caps per token with spend today, allowed calls, account kind, verification |
| `GET /v1/agents/:agentId?account=0x…` | none | The same reading by agent ID and account |
| `GET /v1/check/by-signer/:address` | API key | A signed payer check: the reading plus the agent's latest probe, signed with EIP-712 by the check signer |
| `GET /v1/check/by-agent/:agentId?account=0x…` | API key | The same check by agent ID and account |

A signed check answers:

```json
{
  "result": { "signer": "0x…", "account": "0x…", "agentId": "26675", "status": 1, "caps": [ … ], "verified": true,
              "endpointsLive": false, "issuedAt": "…", "validUntil": "…" },
  "signature": "0x…",
  "checkSigner": "0x…",
  "domain": { "name": "Aphrodel Check", "version": "…", "chainId": 4663, "verifyingContract": "0x96fa1422b5f03ca038b71a4320a8f821f00af97d" },
  "extras": { "targets": [ … ], "coverage": "…", "probe": null }
}
```

Status is `0` none, `1` active, `2` paused, `3` revoked, `4` expired. The check signer is the one `AphrodelAttestor`
names on chain; the SDK's `checkPayment()` verifies the signature against it.

## Credits and keys

| Route | Key | Does |
| :--- | :--- | :--- |
| `GET /v1/pricing` | none | Check prices: included checks per month, pack and plan prices, rate limits |
| `POST /v1/credits` | x402 | Buys a credit pack (or `?product=plan`). Answers 402 with the payment terms; repeat with `PAYMENT-SIGNATURE` to pay in USDG and receive credits and an API key |
| `GET /v1/credits` | API key | Credits, plan and this month's checks |
| `GET /v1/keys/nonce?address=0x…` | none | The message to sign for a new key |
| `POST /v1/keys/rotate` | signature | `{ address, nonce, signature }`: issues a new key and retires the old one |
| `GET /v1/account/nonce?address=0x…` | none | The dashboard sign-in message (read only, moves no funds) |
| `POST /v1/account/session` | signature | `{ address, nonce, signature }`: a read-only dashboard session |

Live prices (`GET /v1/pricing`): the first 1,000 checks each month are included; a pack is 500 credits for 1 USDG and a
check costs 2 credits, or 1 credit beyond 100,000 checks a month; the monthly plan is 49,500 credits over 30 days for
99 USDG.

## x402 facilitator for merchants

Each merchant wallet has one payment address, known before it is created. Point x402 middleware at
`https://api.aphrodel.me/v1/x402` and set each price's `payTo` to that address.

| Route | Does |
| :--- | :--- |
| `GET /v1/x402/supported` | The assets and transfer methods accepted, and the fee (`feeBps`: 20, so 0.2%) |
| `GET /v1/merchants/:address` | The merchant's payment address, whether it is created, its fee and the last 30 days settled |
| `POST /v1/x402/verify` | x402 verify: `{ x402Version: 2, paymentPayload, paymentRequirements }` |
| `POST /v1/x402/settle` | x402 settle: submits the payer's EIP-3009 authorization on chain |
| `GET /v1/merchants/profile/nonce?address=0x…` · `POST /v1/merchants/profile` | A public name, link and description, saved with a wallet signature (no transaction) |

A price for one request of 0.01 USDG:

```json
{
  "scheme": "exact",
  "network": "eip155:4663",
  "asset": "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
  "amount": "10000",
  "payTo": "0xYOUR_PAYMENT_ADDRESS",
  "maxTimeoutSeconds": 300,
  "extra": { "assetTransferMethod": "eip3009", "name": "Global Dollar", "version": "1" }
}
```

The facilitator settles an authorization that is still valid for at least 120 seconds, so keep `maxTimeoutSeconds`
at 300. Payments collect at the payment address; Aphrodel's keeper forwards them to the merchant wallet, and any wallet
can call `forward(token)` on it at any time. Each forward keeps 0.2% for Aphrodel.

## Data

Signed records of Robinhood Chain activity and Aphrodel's own ledger. Each answer is signed with EIP-712 in the domain
`Aphrodel Data` (`GET /v1/data/signer` gives the signer and types).

| Route | Key | Returns |
| :--- | :--- | :--- |
| `GET /v1/data` | none | The catalog: datasets, their views and prices |
| `GET /v1/data/datasets/:id?view=…&limit=…` | API key or x402 | One answer: records, `queryHash`, `recordsHash`, `asOfBlock`, `signature` |
| `POST /v1/data/packs` | x402 | 1,000 calls for 1 USDG on your key |
| `GET /v1/data/account` | API key | Calls left on the key |
| `GET /v1/data/signer` | none | The data signer and the EIP-712 types |

Datasets: `agents`, `agent-economy`, `stock-actions`, `stock-liquidity`, `pons-launches`, `chain-health`. A request
without a key answers 402 with a pack (1,000 calls for 1 USDG); paying it answers the request and issues a key with
the remaining calls.

### Data providers

Anyone can list an x402 data endpoint in `DataProviderRegistry` from aphrodel.me/data/providers; agents pay the
provider's payment address per call, settled through the data facilitator, and Aphrodel keeps 1%.

| Route | Does |
| :--- | :--- |
| `GET /v1/data/providers` | Every listing: endpoint, name, price per call, payment address |
| `GET /v1/data/providers/:address` | One provider's listing |
| `GET /v1/data/x402/supported` · `POST /v1/data/x402/verify` · `POST /v1/data/x402/settle` | The data facilitator, same interface as the merchant one |

## Health

`GET /health` answers `{ "ok": true, "chainId": 4663 }`. `GET /v1/releases` lists which product features are open.

## Related

[sdk](https://github.com/Aphrodelme/sdk) (typed client, agent payments, check verification) ·
[mcp](https://github.com/Aphrodelme/mcp) (the same for MCP clients) · [interfaces](https://github.com/Aphrodelme/interfaces) ·
[docs](https://github.com/Aphrodelme/docs)

## License

MIT

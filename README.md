<div align="center">
  <img src="./docs/screenshots/pulseguard-logo.png" alt="PulseGuard Logo" width="84" height="84" />
  <h1>PulseGuard</h1>
  <p><strong>Sub-Second Reactive Omni DeFi Protection on Base Sepolia (200ms Blocks) ⇄ Reactive Lasna (~1s Finality)</strong></p>
  <p>
    Built for the <strong>Reactive Omni Buildathon — Every Second Counts</strong> track. Autonomous Stop-Loss, Take-Profit, and Liquidation Shield positions executed end-to-end in <strong>1–2 seconds (4–8 Base Sepolia blocks)</strong> with zero off-chain bots and on-chain latency telemetry.
  </p>
  <p>
    <a href="https://cecon123.github.io/pulseguard/"><strong>Live Telemetry App</strong></a> ·
    <a href="https://cecon123.github.io/pulseguard/pulseguard-demo.mp4"><strong>Narrated HD Demo Video</strong></a> ·
    <a href="https://sepolia.basescan.org/address/0xBBE032FDC9D3520fFE9D143035955BEE7415d507"><strong>Vault (BaseScan)</strong></a> ·
    <a href="https://lasna.reactscan.net/address/0x335525e0c941E09EffA2b991e843096A3b8f6813"><strong>Reactor (Reactscan)</strong></a>
  </p>
</div>

---

## Why This Needs Reactive Omni

On Base Sepolia's Denim upgrade (**200ms block times**), a flash price shock can wipe out a leveraged DeFi vault or blow past a trader's stop-loss in seconds. Under legacy ~7-second reactive chains, an event-to-callback protection loop takes **14–18 seconds** (arriving 70–90 Base blocks late).

**PulseGuard** uses **Reactive Omni** (`SYSTEM = 0x8888...8888`, `requestCallbackV_1_0`, CometBFT ~1s instant finality) to mirror armed user rules directly in Lasna persistent state and deliver authenticated callbacks (`onlyServiceProvider` + `onlyCallbackSender`) back to Base Sepolia in **1–2 seconds** — roughly **10× faster** than legacy reactive architectures, with **zero off-chain keepers, zero cron servers, and zero private keys running on a server**.

---

## Measured Live Full-Loop Latency (Verified On-Chain)

Every number below was recorded live on-chain across Base Sepolia (`84532`) and Reactive Lasna (`5318007`):

| Loop | Trigger Rule | Origin Event (Base Sepolia) | Reactive Omni `react()` (Lasna) | Callback Settlement (Base Sepolia) | Measured Latency | Base Block Delta |
|---|---|---|---|---|---|---|
| **Loop #1** | Stop-Loss (`$3,050 → $3,010`) | [`0x8739…f1a3`](https://sepolia.basescan.org/tx/0x8739be1a58e50ffee8b4373694cc86397c37507da8cb7432517b6513c137f1a3) (`#66321465`) | [`0x0b4d…5f86`](https://lasna.reactscan.net/tx/0x0b4d0f6829e2ecebe6fd2239b3d543f703be068ce003d849ae57120c21f45f86) (`#9748322`) | [`0x4592…5a7f`](https://sepolia.basescan.org/tx/0x45928f91be17723fd5fcfc7b8ace06b67d7c0239e09ae33760f0351012885a7f) (`#66321473`) | **2s** (`~1.6s`) | **Δ 8 blocks** |
| **Loop #2** | Liquidation Shield (`$2,920 → $2,890`) | [`0xe701…6425`](https://sepolia.basescan.org/tx/0xe70112ebafbfb9c2d100ddc5b2dd59b0840f4d78fb1d22429f48140e40e56425) (`#66321484`) | [`0x4ee5…ca0c`](https://lasna.reactscan.net/tx/0x4ee597bee9d25fd4292b0eb86c2dd0b7a4ecf14c2974c13a2e145ba65fb7ca0c) (`#9748325`) | [`0xe298…df1f`](https://sepolia.basescan.org/tx/0xe298d64602a23c41b4daf2cfd4f1afbde0f7e96f42426246b2cc9c7c8214df1f) (`#66321488`) | **1s** (`~0.8s`) | **Δ 4 blocks** |
| **Loop #3** | Take-Profit (`$3,380 → $3,420`) | [`0x7bcf…8002`](https://sepolia.basescan.org/tx/0x7bcf04a22e12517599e5e822998d71c4e8f16be1a94cf189ac8e80f13b138002) (`#66321525`) | [`0x9d29…c6ff`](https://lasna.reactscan.net/tx/0x9d2997bb17d7d12a212c389018823038bbfc49f052c94626cf5ac542567dc6ff) (`#9748333`) | [`0xe8b0…8b4d`](https://sepolia.basescan.org/tx/0xe8b0ca379e21e9d71ee67c0157c673d74ddf8117ee2623506aa2f7513d2d8b4d) (`#66321532`) | **2s** (`~1.4s`) | **Δ 7 blocks** |

- **Measured Average Full-Loop Latency:** **1.67 seconds** (1.27 seconds by 200ms Base Sepolia block delta)
- **Hop 1 → Hop 2 (Origin → Lasna `react()`):** **< 1 second** across all 3 loops

---

## Product Screenshots (Live Dual-Chain RPC)

| Live Telemetry, Price & Trigger Chart, and Latency Benchmark | Trigger & Arm Console + Foundry CLI |
|---|---|
| ![PulseGuard Live Telemetry](./docs/screenshots/telemetry.png) | ![PulseGuard Console](./docs/screenshots/console.png) |

| Dual-Chain Omni Contracts & Lasna Hop-2 Reaction Log |
|---|
| ![PulseGuard Omni Architecture](./docs/screenshots/architecture.png) |

---

## Deployed Contracts

| Contract | Network | Address |
|---|---|---|
| **`PulseGuardVault`** (Origin + `AbstractCallback`) | Base Sepolia (`84532`) | [`0xBBE032FDC9D3520fFE9D143035955BEE7415d507`](https://sepolia.basescan.org/address/0xBBE032FDC9D3520fFE9D143035955BEE7415d507) |
| **Base Sepolia Callback Proxy** | Base Sepolia (`84532`) | [`0x476F44b11F5C942c58f4c8E3d0300E5710743585`](https://sepolia.basescan.org/address/0x476F44b11F5C942c58f4c8E3d0300E5710743585) |
| **`PulseGuardReactor`** (`AbstractReactive` Omni) | Reactive Lasna (`5318007`) | [`0x335525e0c941E09EffA2b991e843096A3b8f6813`](https://lasna.reactscan.net/address/0x335525e0c941E09EffA2b991e843096A3b8f6813) |
| **Reactive Omni `SYSTEM` Contract** | Reactive Lasna (`5318007`) | [`0x8888888888888888888888888888888888888888`](https://lasna.reactscan.net/address/0x8888888888888888888888888888888888888888) |
| **Subscription Registration Tx (3 Topics)** | Reactive Lasna (`5318007`) | [`0xb5e33130…50576`](https://lasna.reactscan.net/tx/0xb5e331309d7f273919eb65d346c5e4c6ca6ed18fa963f3ebd10903a35f950576) |

Full deployment & proof manifest: [`deployments/omni-base-sepolia.json`](./deployments/omni-base-sepolia.json).

---

## Architecture

```mermaid
flowchart LR
    User["Trader / Vault Owner"] -->|"1. armPosition() / pushMarketTick()"| Vault["PulseGuardVault\nBase Sepolia (84532 · 200ms)"]
    Vault -->|"PositionArmed / MarketTick Logs"| System["Reactive Omni SYSTEM\n0x8888...8888 (Lasna 5318007)"]
    System -->|"2. react(LogRecord) (~1s finality)"| Reactor["PulseGuardReactor\nMirrors Rules + Evaluates Breaches"]
    Reactor -->|"SYSTEM.requestCallbackV_1_0\n(800k gas limit)"| System
    System -->|"3. Reactive Signer Delivery"| Proxy["Base Sepolia Callback Proxy\n0x476F...3585"]
    Proxy -->|"executeProtection(reactiveSender, ...)\nonlyServiceProvider + onlyCallbackSender"| Vault
```

---

## Local Verification & Reproduction

### 1. Smart Contract Tests (Foundry · `solc 0.8.29`)
```bash
cd contracts
forge test -vvv
```
Tests verify all 3 Omni subscriptions, full Stop-Loss / Take-Profit / Cancel loops with latency measurement, `NotAuthorized` / `CallbackNotAuthorized` callback auth enforcement, and 256-run direction fuzzing.

### 2. Web App Tests & Dev Server
```bash
cd web
npm install
npm test
npm run dev
```

### 3. Trigger a Live Cross-Chain Loop on Testnet
```bash
# Push a new Base Sepolia price tick and watch Lasna react + deliver callback in ~1-2s:
cast send 0xBBE032FDC9D3520fFE9D143035955BEE7415d507 \
  "pushMarketTick(uint256)" 274000000000 \
  --rpc-url https://sepolia.base.org \
  --private-key "$PRIVATE_KEY"
```

---

## License

MIT

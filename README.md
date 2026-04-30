# ⚡ AlphaEdge

Elite momentum trading agent. Scans stocks, scores them on technical signals, and tracks open positions with live P&L.

---

## Commands

### `scan` — Score and rank stocks by momentum

```bash
node trader.js scan SHOP.TO CNQ.TO TD.TO AAPL NVDA
# or
npm run scan SHOP.TO CNQ.TO TD.TO
```

Fetches 45 days of daily data per ticker, calculates RSI and EMA, scores each stock out of 4, and saves results to `watchlist.json`.

---

### `add` — Open a new position

```bash
node trader.js add SHOP.TO 92.50 87.00 105.00
#                  TICKER  ENTRY  STOP  TARGET
```

Stores the position in `positions.json` with entry price, stop loss, target, and date added.

---

### `positions` — View all open positions

```bash
node trader.js positions
# or
npm run positions
```

Fetches live prices for every position and shows current P&L, stop/target status, and a summary line.

---

### `remove` — Close a position

```bash
node trader.js remove SHOP.TO
```

Removes the ticker from `positions.json`.

---

## Scoring Rules

Each stock is scored out of **4 points**:

| # | Signal | Condition | Points |
|---|--------|-----------|--------|
| 1 | Price above EMA | Current price > 9-day EMA | +1 |
| 2 | RSI in range | RSI between 50 and 70 | +1 |
| 3 | Volume surge | Today's volume ≥ 2× 10-day average | +1 |
| 4 | Price range | Price between $5 and $50 | +1 |

---

## Signals

| Signal | Score | Meaning |
|--------|-------|---------|
| 🟢 **BUY** | ≥ 3 | Strong momentum — multiple signals aligned |
| 🟡 **WATCH** | 2 | Mixed signals — monitor for confirmation |
| ⬜ **SKIP** | ≤ 1 | Weak setup — no edge present |

---

## Position Status

| Indicator | Meaning |
|-----------|---------|
| 🎯 TARGET HIT | Price has reached or exceeded your target |
| ⚠️ STOP HIT | Price has fallen to or below your stop loss |
| NEAR STOP | Price is within 2% of stop loss — risk elevated |
| OPEN | Position running normally |

---

## npm Shortcuts

```bash
npm run scan AAPL NVDA       # scan tickers
npm run positions             # view open positions
npm run help                  # show help menu
```

---

## Output Files

| File | Contents |
|------|----------|
| `watchlist.json` | Last scan results with timestamp and all scores |
| `positions.json` | All open positions with entry, stop, target, date |

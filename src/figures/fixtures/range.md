# `range`: Distribution over a range with a cursor and drains

- priority 1; fallback used: `table`; seen in recap `5fb53d0b`, point 2, beats 6-7
- **Summary.** Bars of a quantity over a continuous range (ticks, buckets, price bands) with a current-position cursor, what lies on each side of it, and animated removal from one side.
- **What it shows.** A horizontal axis is a range (here: price ticks). Bars show how much sits in each band (here: liquidity of positions); the bars above the cursor hold one asset, the bars below hold the other (two colours). A cursor marks the current position (here: the current price), and a highlighted band shows what is 'active' at the cursor (here: zero, the price sits in a gap). An action drains one side (an arrow sweeps the bars above the cursor away into a tile 'token0 = …'), then the other side. Result tiles show the totals, and a comparison line ('matches the tick sum within 0.01 %').
- **Step actions.** move cursor <at>; highlight active band; drain <above|below> into <tile>; set tile; compare <a> <b> <tolerance>
- **Why not existing.** `chart`: chart (contract, not built) has bars over categories, but no continuous range, no cursor, no sides, no drain animation.
- **Lost with the fallback.** The viewer cannot see why a pool with zero active liquidity still holds tokens, or what 'the largest swap each way' takes out.
- **Narration it illustrates.** "Ekubo pools with no active liquidity at the current price were never revalued … Now the largest swap each way shows what the pool really holds."
- **Data sketch.**

```json
{
  "axis": {
    "label": "price (tick)",
    "from": -120,
    "to": 120
  },
  "cursor": {
    "at": 0,
    "label": "current price"
  },
  "bands": [
    {
      "from": -120,
      "to": -40,
      "value": 5.2,
      "side": "below",
      "unit": "token1"
    },
    {
      "from": 20,
      "to": 90,
      "value": 3.1,
      "side": "above",
      "unit": "token0"
    }
  ],
  "active": {
    "value": 0,
    "label": "active liquidity at price"
  },
  "illustrative": true
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 2, beats 6-7, fallback `table`: "Ekubo pools with no active liquidity at the current price were never revalued … Now the largest swap each way shows what the pool really holds."

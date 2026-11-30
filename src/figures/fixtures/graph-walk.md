# `graph-walk`: Graph walk with frontier, taint and edge drill-down

- priority 1; fallback used: `flow`; seen in recap `5fb53d0b`, point 1, beats 0-7
- **Summary.** A graph of entities (nodes) and links (edges, possibly many per pair) walked step by step: current node, queue, visited set, values written at nodes, failed links and a status spreading from them.
- **What it shows.** Nodes are entities (here: tokens), edges are links between them (here: pools; several pools between one pair are one bundled edge with a count and a depth). The walk starts from seed nodes and visits them hop by hop; a side panel shows the queue in order and the visited set. A visited node gets a value label (here: its price). An edge can fail (red cross with a short error); a status (here: 'uncertain') then spreads to every node reachable only through failed edges, while nodes with another good path keep their status. Any edge or node can be opened (camera zooms in, then an inner scene such as `anatomy` replaces it) and closed again. Before/after chapters replay the walk on the same layout. Two concurrent evaluations can be drawn as racing packets to show order-dependence.
- **Step actions.** visit <node> (sets current, moves it from queue to visited); enqueue [<node>…] in a given order; value <node> <label>; fail <edge> <error text>; taint <status> from <edge> (engine computes reachability, or explicit list); race [<edge>,<edge>] winner <edge>; open <edge|node> / open null; ghost <outcome> / clear ghost; camera, focus, pulse, callout as in flow
- **Why not existing.** `flow`: no queue/visited state, no node values, no taint propagation, packets cannot race, no drill-down on an edge, bundled multi-edges not supported. `tree`: a walk over a graph with cycles and shared children is not a tree.
- **Lost with the fallback.** The viewer does not see the walk order, which tokens became uncertain and why, or the race that made prices change between passes.
- **Narration it illustrates.** "On every pass, the indexer prices tokens by starting from tokens it already knows and walking through pools to new tokens. … Tokens that could only be priced through it are marked uncertain. … A token reachable from two parents took the price of whichever finished first."
- **Data sketch.**

```json
{
  "nodes": [
    {
      "id": "wbnb",
      "label": "WBNB",
      "role": "seed|normal",
      "value": "$612",
      "status": "ok|uncertain|unpriced"
    }
  ],
  "edges": [
    {
      "id": "wbnb-x",
      "from": "wbnb",
      "to": "x",
      "count": 1500,
      "weight": "$4.1M",
      "inside": "<scene of template anatomy>"
    }
  ],
  "queue": {
    "show": true,
    "label": "next to visit"
  },
  "illustrative": true,
  "limits": {
    "nodes": 16,
    "edges": 30
  }
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 1, beats 0-7, fallback `flow`: "On every pass, the indexer prices tokens by starting from tokens it already knows and walking through pools to new tokens. … Tokens that could only be priced through it are marked uncertain. … A token reachable from two parents took the price of whichever finished first."

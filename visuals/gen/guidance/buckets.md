# buckets

## Summary

What piles up in a queue, a cache, a rate window or a batch, and which item moves on next: jobs in a queue and the workers that take them, entries of a cache and what it evicts, requests in a rate window, messages collected into a batch, messages that go to a retry queue and end in a dead-letter list. Choose `flow` instead when requests, jobs or data travel between services and the path is the point, such as a request that no longer waits for the work; `states` when the story follows one item, through a status the code stores, from its first try to its end; and `pipeline` when one thing moves once through stages in a fixed order.

## Objects

A buckets picture is a row of containers holding items. Its content is `buckets`, drawn left to right, and `items`.

- **Buckets** are real containers in the code: a queue, a worker or a pool of them, a cache, a rate window, a batch, a stack, or a list of what is done or dropped. `kind`: `queue`, `stack`, `cache`, `window`, `batch`, `worker` or `list` (the default). `label`: the code's name or role, short (`Outbox`, `Thumbnailer`). `sublabel`: one fact such as `SQS`, `waits 30 s`, `3 per second`. `capacity`: the limit the code sets (queue size, concurrency, rate limit, cache size), when it is 8 or less; leave it out when there is none. A bucket is drawn as tall as the most slots it needs at any step, for its capacity, for the items it holds, or for the items that pass through it with `via`: over 8 the validator warns, over 16 it refuses, so keep each bucket to 8 items or fewer at every step. When the code's limit is larger than 8, do not draw it as slots: leave `capacity` out, write the real limit in the sublabel (`100 a minute`) and in `data`, and show the moment it is full with a badge such as `full`. A full bucket, with slots or without, gets `"status": "error"` only when it refuses what comes, as a rate window does; `busy` when what comes waits, as for a pool; and no status when it flushes or evicts as designed. The items drawn are a few of them: give the real count in `say` ("497 events wait in the batch") and, when it matters, in a badge (`497 events`). Never say that the drawn items stand for others: that describes the drawing. `holds`: the item ids in it before the first step, from the top slot down. `ref`: where the code declares the queue, the cache or the worker.
- **Items** are example jobs, messages, entries or requests, like example rows: `id` and `label` only, plus `note`, `ref`, `data` and `change`. Label them by what a reader recognises (`Order 1041`, `report.pdf`, `key A`); put a cache key or a message id into `note` or `data`. An item has no `hidden`: it is drawn while a drawn bucket holds it, and an item no bucket holds is outside the picture until a step puts it in one. Up to sixteen items.
- Order inside a bucket is yours and tells the story: a queue lists the next item to leave first, a stack its top first, an LRU cache the most recently used first.
- A worker is a `worker` bucket with capacity 1, or with the code's concurrency when that is 8 or less. Done items go to a `list` bucket, or leave the picture. A source such as an API or a database needs no bucket: a new item enters the bucket where it is first kept.
- Large amounts (12 000 messages waiting) are a badge on the bucket, not items.
- Marks: a bucket the work added has `"change": "added"`, and `"hidden": true` when it enters the story later. A changed limit is a `capacity` step with `"mark": { "<id>": "changed" }`. When the work raises a limit past 8, leave `capacity` out of the definition. When the old limit is 7 or less, set it in step 0, such as `"capacity": { "<bucket>": 4 }` for a limit of 4, and in the step that raises it write `"capacity": { "<bucket>": null }`, which removes the slot outlines, with the new limit in the sublabel: the item the old limit refused then still fits in 8 slots. When the old limit is 8 or more, give it in the sublabel from the start, and change the sublabel with `set` in that step. Either way mark the bucket `changed` in that step, draw a few of its items with the count as a badge (`12 running`), and name both limits in `data` (`limit before`, `limit now`), since `data` does not change with the steps.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Two to five buckets; the row of buckets is the width of the picture: keep bucket labels short, badges on buckets to about 8 characters, and callouts on one or two buckets, since each bucket with a callout keeps a margin beside it at every step.

## Steps

Fields only buckets have:

- `holds` (lasting): `{ "<bucket>": [item ids, top first] }`: the full contents of these buckets from this step on. Name only the buckets whose contents you set. Naming an item takes it out of the bucket it was in; an item that was in a named bucket and is in none of the lists leaves the picture. Moves are drawn by themselves. `holds` may fill a hidden bucket, and one step may `show` a bucket and fill it: new items appear with it, and items that move in from another bucket arrive once it has appeared.
- `capacity` (lasting): `{ "<bucket>": 4 }`, or `null` to return to the definition. The contents may never be more than the capacity.
- `via` (momentary): `{ "<item>": [buckets] }`: the buckets an item passes on its way in this step, such as a worker that hands it on at once; `holds` still gives the bucket where it ends. The item must be in the picture before and after the step, and a passed bucket must have room.
- A `set`, `mark` or `pulse` on a bucket where an item arrives in this step, from another bucket, through a pass, or from another slot of the same bucket, starts when the item gets there, so "the job reaches the worker, and the worker becomes busy" is one step. An item that enters from outside makes nothing wait, and a `pulse` on the item itself starts at once.

How to cut the story into steps:

- Step 0: the buckets with their first items, nothing moving.
- Then one event per step: a worker takes a job, a hit moves an entry to the top (`pulse` the entry), a miss loads one and evicts another, a failure sends a job to `retry`, a full window refuses a request.
- Keep a queue or a cache to about five drawn items: when an item leaves the top or enters there, every item under it moves a slot, and more than six items that move, enter or leave in one step give a warning. Show a long queue as a few items and a badge with the count.
- Give an item `status` for its fate (`active`, `ok`, `error`) and a badge such as `try 2`; clear badges with `null` when they stop being true. A status on an item starts at once, also while the item moves; when it belongs to the moment of arrival, set it at the next step or on the bucket.
- Before and after a change fit on the same buckets: a chapter `Before`, then `After` with the new bucket shown or the new capacity set.
- End with the result: the queue drained, the cache with room, what waits for a person.

## Mistakes

- Writing `holds` as a change list: `"queue": ["m4"]` leaves only `m4` in the queue. Write the whole list.
- One item in two lists of one step, or in the `holds` of two buckets in the definition.
- More items in a bucket than its capacity, at any step.
- `hidden`, `show` or `hide` on an item; `camera` on an item (fit its bucket); a `callout` on an item that moves, enters or leaves in that step (pin it to the bucket).
- `focus` or `pulse` on an item that no drawn bucket holds.
- `via` that names the bucket the item starts or ends in: list only the buckets in between, usually one.
- `via` for an item that enters in that step, or through a bucket that is full or hidden; `via` through a bucket that holds other items draws the item overtaking them.
- A `holds` entry that gives a bucket what it would hold anyway, such as `"done": []` when its only item is named elsewhere.

## Good and bad

Good: the work added a rate limit of three requests per second per API key. Buckets: `window` (kind `window`, capacity 3), `served` and `rejected` (kind `list`, `rejected` added). Steps: three requests enter the window; a fourth arrives and goes to `rejected` with `error`, while the window pulses; a second later the two oldest leave the window and a new request is taken.

Bad: one bucket "System" holding every request the service ever saw, or an item per row of a table: nothing in it piles up or moves.

window.SYS_SHORTS_DATA = window.SYS_SHORTS_DATA || [];

window.SYS_SHORTS_DATA.push(
  {
    id: 'queues-vs-streams',
    num: 22,
    module: 'm5',
    level: 'Core',
    readTime: '95s',
    title: 'Message Queues vs. Event Streams (SQS vs. Kafka)',
    tldr: 'Queues delete messages once a worker processes them (great for jobs); Log-based Event Streams retain ordered events so multiple consumers can read and replay independently.',
    hook: 'You need Analytics, Fraud Detection, and Billing to all react to "OrderPlaced" events—AND you want to replay last week’s events to fix a bug in Analytics.',
    labId: 'lab-queue-vs-stream',
    visualLabel: 'Queue vs Log Simulator',
    beats: [
      { head: 'Message Queues (SQS, RabbitMQ)', body: 'Point-to-point task distribution: broker tracks per-message ACK state and deletes the message once consumed. Great for independent background jobs (email, image resize, retries + DLQ).' },
      { head: 'Log-Based Event Streams (Kafka, Pulsar, Kinesis)', body: 'Append-only immutable partitioned log retained for days/forever. Consumers track their own offset pointer—so 5 different services read the same stream at their own pace AND can rewind offsets to replay history!' },
      { head: 'Ordering Guarantee = Per Partition', body: 'Kafka guarantees strict FIFO order ONLY within a single partition (not across partitions). Key events by entity ID (e.g., order_id or user_id) so related events land in the same partition.' }
    ],
    tradeoffs: {
      use: 'SQS/RabbitMQ for simple work queues, per-message visibility timeouts, and priority tasks; Kafka/Kinesis for high-throughput event backbones, multi-subscriber fan-out, and event replay.',
      avoid: 'Operating a Kafka cluster just to send password-reset emails (massive operational overhead vs. managed SQS).',
      breaks: 'Poison-pill messages block an entire Kafka partition if consumers retry infinitely instead of routing bad records to a Dead-Letter Queue (DLQ).'
    },
    tools: ['Apache Kafka', 'AWS SQS / SNS', 'RabbitMQ', 'Redpanda', 'NATS JetStream'],
    deepDive: 'Note a critical Kafka scaling limit: <strong>max active consumers in a consumer group = number of partitions</strong>. If a topic has 6 partitions, spinning up 12 consumer pods leaves 6 pods completely idle. Plan partition counts ahead of time (or scale work asynchronously inside workers carefully without breaking offset commit order).',
    quiz: {
      q: 'Why can a brand-new Fraud ML service consume the last 7 days of "PaymentCreated" events from Kafka without the Payments service re-sending anything?',
      options: [
        'Kafka queries the Payments SQL database directly',
        'Kafka persists events in a durable append-only log and tracks each consumer group’s offset independently',
        'Kafka broadcasts every event over UDP indefinitely'
      ],
      answer: 1,
      explain: 'Because Kafka retains the immutable log for a configured retention period and doesn’t delete on read, a new consumer group simply starts at offset 0 and reads history independently.'
    }
  },
  {
    id: 'pubsub-competing',
    num: 23,
    module: 'm5',
    level: 'Core',
    readTime: '75s',
    title: 'Pub/Sub Fan-Out & Competing Consumers',
    tldr: 'Combine Pub/Sub (broadcast to N services) with Competing Consumers (parallel workers per service) to decouple teams and scale independently.',
    hook: 'Checkout synchronously calls Inventory, Email, Loyalty Points, and Warehouse webhooks—when the Email provider slows down to 4 seconds, checkout crashes.',
    visualLabel: 'SNS+SQS Fan-out Pattern',
    beats: [
      { head: 'Publish / Subscribe (Fan-Out)', body: 'Producer publishes "OrderConfirmed" once to a topic without knowing who listens. Adding a new subscriber (e.g., Referral Rewards) requires zero changes to Checkout.' },
      { head: 'Competing Consumers (Worker Pool)', body: 'Multiple stateless worker instances pull from the SAME queue so each message is processed by only ONE worker—letting you autoscale workers horizontally on queue depth.' },
      { head: 'The Classic SNS → SQS Combo (or Kafka Consumer Groups)', body: 'Publish once to SNS (or a Kafka topic); each downstream service gets its own SQS queue (or Consumer Group) with competing workers. One slow team never blocks another.' }
    ],
    tradeoffs: {
      use: 'Any side-effect that does not need to block the user’s HTTP response (notifications, analytics, search indexing, invoicing).',
      avoid: 'Hidden long event chains (A → B → C → D) with no tracing—debugging "why didn’t this happen?" becomes a nightmare without correlation IDs.',
      breaks: 'Unbounded queue growth if a downstream consumer stalls without alerting on queue lag / consumer offset lag.'
    },
    tools: ['AWS SNS + SQS', 'Kafka Consumer Groups', 'Google Pub/Sub', 'Dead-Letter Queues'],
    deepDive: 'Always attach a <strong>Dead-Letter Queue (DLQ)</strong> with max receive count (e.g., 5 retries). Without a DLQ, a single malformed JSON payload causes infinite retry loops, burning CPU and blocking valid traffic. Alert on DLQ depth > 0!',
    quiz: {
      q: 'Order Service publishes OrderPaid. Email Service has 4 replicas and Billing Service has 3 replicas. You want BOTH services to get every event, but only ONE Email replica to send the email. How?',
      options: [
        'Put all 7 replicas on a single shared SQS queue',
        'Fan-out via Pub/Sub (SNS/Kafka topic) into one queue/consumer-group per service, with competing workers inside each service',
        'Have Order Service send 7 HTTP POST calls directly'
      ],
      answer: 1,
      explain: 'Pub/Sub copies the event to each service’s own queue (or Kafka consumer group), and competing consumers ensure only one replica within Email and one within Billing processes each copy.'
    }
  },
  {
    id: 'delivery-idempotency',
    num: 24,
    module: 'm5',
    level: 'Core',
    readTime: '85s',
    title: 'Delivery Guarantees & Idempotency Keys',
    tldr: 'True network "exactly-once delivery" is impossible—design for at-least-once delivery + idempotent receivers so retries never double-charge.',
    hook: 'The Payment API charged a customer $500, committed to DB, and the network dropped right before sending HTTP 200. The mobile app retried—charging the customer $1,000.',
    visualLabel: 'Idempotency Key Flow',
    beats: [
      { head: 'The 3 Delivery Semantics', body: 'At-Most-Once (fire & forget—may lose data, great for non-critical metrics). At-Least-Once (retry until ACK—zero data loss, CAN deliver duplicates). Effectively-Once = At-Least-Once + Idempotent Consumer.' },
      { head: 'How Idempotency Keys Work', body: 'Client generates a unique UUID (Idempotency-Key: req_9a8f) per user intent and sends it on every retry. Server records the key in a UNIQUE constraint table (or Redis) inside the same DB transaction as the mutation.' },
      { head: 'Replaying the Saved Result', body: 'If the same key arrives again, the server skips re-executing the side effect and returns the exact saved response from the first execution.' }
    ],
    tradeoffs: {
      use: 'Idempotency keys on EVERY mutating money/order/booking API and every async queue consumer.',
      avoid: 'Generating the idempotency key on the server (defeats the purpose if the client retries after a timeout!).',
      breaks: 'Non-atomic idempotency checks (checking Redis, executing payment, then crashing before saving the key) or forgetting to handle concurrent identical retries (lock/unique-constraint the key).'
    },
    tools: ['Stripe Idempotency-Key', 'SQL UNIQUE Constraints', 'Redis SETNX', 'Inbox Pattern'],
    deepDive: 'The <strong>Inbox Pattern</strong> for message consumers: insert <code>(message_id)</code> into a <code>processed_messages</code> table with a primary key constraint inside the <em>same SQL transaction</em> as your business update. Duplicate deliveries hit a primary-key conflict and roll back cleanly—giving rock-solid effectively-once processing.',
    quiz: {
      q: 'Why can’t TCP or Kafka alone prevent a customer from being double-charged when a mobile app retries a timed-out POST /charge request?',
      options: [
        'TCP does not encrypt JSON bodies',
        'The client cannot distinguish "request never reached server" from "server succeeded but the ACK was lost"—so the server must deduplicate via a client-supplied Idempotency Key',
        'HTTP POST requests are automatically deduplicated by load balancers'
      ],
      answer: 1,
      explain: 'In an unreliable network (Two Generals Problem), a timeout is ambiguous. Only an idempotency key persisted atomically with the charge guarantees safe retries.'
    }
  },
  {
    id: 'backpressure-load-leveling',
    num: 25,
    module: 'm5',
    level: 'Intermediate',
    readTime: '80s',
    title: 'Backpressure & Queue-Based Load Leveling',
    tldr: 'When producers outpace consumers, either buffer spikes safely in a bounded queue (load leveling) or signal upstream to slow down / shed load (backpressure) before RAM explodes.',
    hook: 'A flash sale drove 50,000 webhook events/sec into a service that can only write 2,000/sec. Its unbounded in-memory queue grew to 32 GB and OOM-killed every pod in a loop.',
    visualLabel: 'Load Leveling & Load Shedding',
    beats: [
      { head: 'Queue-Based Load Leveling', body: 'Put a durable broker (SQS/Kafka) between spiky producers and steady-rate consumers. The queue absorbs 10× traffic bursts while workers drain at a safe, DB-friendly constant rate.' },
      { head: 'Backpressure (Reactive Flow Control)', body: 'Consumers explicitly tell producers how much work they can handle (pull-based polling, TCP receive window, HTTP/2 flow control, bounded channels) instead of letting producers push unbounded data.' },
      { head: 'Load Shedding (Last Line of Defense)', body: 'When even buffers near saturation, fail fast with HTTP 429/503—shedding low-priority traffic (analytics, recommendations) early so critical traffic (checkout) stays fast instead of timing out everyone.' }
    ],
    tradeoffs: {
      use: 'Bounded queues everywhere in memory; durable broker queues for async bursts; priority-based load shedding on synchronous APIs.',
      avoid: 'Unbounded in-memory buffers or infinite queues with no TTL—serving a 20-minute-old synchronous request wastes work on an already-gone user (LIFO/deadline propagation helps!).',
      breaks: 'Ignoring queue latency—if a queue backs up for hours, downstream SLAs silently violate even though HTTP 202 ingestion looks "green".'
    },
    tools: ['Bounded Channels', 'Adaptive Concurrency (Envoy/Netflix)', 'SQS / Kafka', 'Deadline Propagation'],
    deepDive: 'A killer production technique is <strong>CoDel / LIFO Load Shedding</strong>: when a synchronous request queue backs up, dropping the <em>oldest</em> queued requests (whose callers already timed out) and serving the newest ones immediately recovers goodput instead of wasting 100% of CPU on dead requests.',
    quiz: {
      q: 'Your synchronous API server queue is 100% saturated during a 5× traffic spike. What happens if you use an unbounded in-memory queue instead of failing fast with 503?',
      options: [
        'Requests finish slightly slower, with no other downside',
        'Latency explodes past client timeouts, clients retry (making load worse), RAM fills up, and the server OOM-crashes serving 0% useful work',
        'The CPU automatically doubles its clock speed'
      ],
      answer: 1,
      explain: 'Unbounded queues cause queueing delay to exceed timeouts, triggering retry storms and OOM crashes. Bounded queues + fast 503 load shedding keep the system serving max goodput.'
    }
  },
  {
    id: 'outbox-cdc',
    num: 26,
    module: 'm5',
    level: 'Intermediate',
    readTime: '85s',
    title: 'Transactional Outbox & Change Data Capture (CDC)',
    tldr: 'Never do a naive "write to DB, then publish to Kafka" dual-write—write both the entity and event in one local DB transaction, then relay asynchronously.',
    hook: 'Your Order Service saved Order #4821 to PostgreSQL, then crashed 2ms later before publishing OrderCreated to Kafka. The user paid, but Warehouse never shipped the item.',
    visualLabel: 'Transactional Outbox + CDC',
    beats: [
      { head: 'The Dual-Write Problem', body: 'Updating two separate systems (Postgres + Kafka, or Postgres + Elasticsearch) without a distributed transaction ALWAYS has a failure window where one succeeds and the other fails, leaving permanent inconsistency.' },
      { head: 'Transactional Outbox Pattern', body: 'Inside ONE local ACID DB transaction, insert the Order row AND insert an event row into an `outbox` table. Either both commit or neither does!' },
      { head: 'Relay via Polling or CDC (Debezium)', body: 'A background worker polls the outbox (or better: CDC like Debezium tails the DB WAL/binlog with zero DB query load) and publishes events to Kafka with at-least-once delivery.' }
    ],
    tradeoffs: {
      use: 'Any time a database mutation MUST reliably trigger a Kafka event, webhook, or Elasticsearch sync.',
      avoid: 'Using distributed 2PC (XA transactions) across DB and message broker—slow, fragile, and poorly supported.',
      breaks: 'Outbox relay can publish the same event twice if it crashes before marking published—so downstream consumers MUST still be idempotent!'
    },
    tools: ['Debezium (CDC)', 'Postgres Logical Replication', 'Kafka Connect', 'Outbox Table'],
    deepDive: 'Using <strong>Debezium</strong> to tail the Postgres WAL (<code>pgoutput</code>) on an <code>outbox</code> table gives you the best of both worlds: clean, schema-versioned domain events (unlike raw CDC of internal tables, which couples consumers to your internal SQL schema) with sub-50ms latency and zero polling load on your primary DB.',
    quiz: {
      q: 'What exact failure does the Transactional Outbox pattern eliminate?',
      options: [
        'Slow SQL queries on unindexed columns',
        'Dual-write inconsistency where the DB commit succeeds but the subsequent Kafka publish crashes (or vice versa)',
        'Kafka consumer lag during high traffic'
      ],
      answer: 1,
      explain: 'By committing the business row and the outbox event row atomically in the same local DB transaction, the event is guaranteed to exist if and only if the DB write committed.'
    }
  },
  {
    id: 'rate-limiting',
    num: 27,
    module: 'm6',
    level: 'Core',
    readTime: '95s',
    title: 'Rate Limiting Algorithms',
    tldr: 'Protect APIs from abuse, bots, and noisy tenants by capping requests per key—pick Token Bucket for smooth bursts or Sliding Window for strict fairness.',
    hook: 'One customer accidentally deployed an infinite while-loop calling your API 40,000 times/sec—exhausting your DB pool and taking down every other tenant.',
    labId: 'lab-rate-limiter',
    visualLabel: 'Live Token Bucket Lab',
    beats: [
      { head: 'Token Bucket (Industry Favorite)', body: 'Bucket holds up to B tokens, refilling at rate R/sec. Each request takes 1 token; if empty, return HTTP 429 + Retry-After. Allows controlled short bursts up to B while capping sustained rate at R.' },
      { head: 'Leaky Bucket vs. Fixed Window', body: 'Leaky Bucket processes requests at a strictly constant outflow rate (smooths downstream load, queues bursts). Fixed Window Counter is tiny in RAM but suffers 2× edge-burst spikes across minute boundaries (e.g., 100 at 0:59 + 100 at 1:01).' },
      { head: 'Sliding Window Counter (Best Accuracy/RAM Balance)', body: 'Weighted average of previous + current window counters in Redis. Eliminates the 2× boundary burst while using only 2 integers per user!' }
    ],
    tradeoffs: {
      use: 'Token Bucket (Stripe/AWS standard) for public APIs needing burst tolerance; Sliding Window Counter when strict rolling quotas matter.',
      avoid: 'Non-atomic Redis GET + INCR in app code—concurrent requests race and bypass limits (always use an atomic Redis Lua script!).',
      breaks: 'Global Redis rate limiter failure: decide upfront whether to fail-open (allow traffic if Redis dies—preferable for UX) or fail-closed (block—for strict security/billing).'
    },
    tools: ['Redis + Lua Scripts', 'Envoy RateLimit', 'Cloudflare WAF', 'HTTP 429 + Retry-After'],
    deepDive: 'At extreme scale (millions of QPS), hitting central Redis on every request is too slow. Use <strong>local in-memory token batches</strong>: each API gateway reserves 50 tokens at a time from Redis and decrements locally—trading tiny quota slack for 50× less Redis traffic.',
    quiz: {
      q: 'With a Fixed Window rate limit of 100 req/min, how could a user legally send 200 requests in 2 seconds?',
      options: [
        'By switching from HTTP/1.1 to HTTP/2',
        'By sending 100 requests at 00:59 and 100 requests at 01:00 right across the window boundary',
        'Fixed Window prevents bursts completely'
      ],
      answer: 1,
      explain: 'Fixed Window resets sharply at the boundary, permitting 2× the limit across two adjacent seconds. Sliding Window Counter or Token Bucket eliminates this loophole.'
    }
  },
  {
    id: 'distributed-locking',
    num: 28,
    module: 'm6',
    level: 'Advanced',
    readTime: '90s',
    title: 'Distributed Locking, Leases & Fencing Tokens',
    tldr: 'Distributed locks prevent duplicate work, NOT data corruption—unless you pair leases with monotonic fencing tokens verified by storage.',
    hook: 'Worker A acquired a 30s Redis lock, hit a 35s GC pause while holding it, the lock expired, Worker B acquired the lock and updated the file—then Worker A woke up and overwrote Worker B’s work!',
    visualLabel: 'Lease + Fencing Token Flow',
    beats: [
      { head: 'Acquire with TTL (Lease) + Owner Token', body: 'Use Redis SET lock_key unique_owner_id NX PX 30000. The TTL prevents permanent deadlocks if a worker crashes; the unique owner ID ensures Worker A’s delayed unlock script never deletes Worker B’s lock (check-and-delete via Lua!).' },
      { head: 'Why Naive Locks Still Fail (GC Pauses & Network Delays)', body: 'A process can freeze at ANY instruction after checking "do I still hold the lock?". By the time its write packet reaches storage, its lease may have already expired.' },
      { head: 'Fencing Tokens (True Correctness)', body: 'Lock service (etcd/ZooKeeper) hands out a strictly increasing number (token 33, then 34). The storage server rejects any write carrying a token lower than the highest seen (33 < 34 → REJECTED!).' }
    ],
    tradeoffs: {
      use: 'Redis locks for efficiency ("avoid running the same cron job twice"); etcd/ZooKeeper + Fencing Tokens (or DB row locks) for strict correctness ("never double-write").',
      avoid: 'Relying on async-replicated Redis (even Redlock) as a safety-critical correctness lock without storage-side fencing or DB unique constraints.',
      breaks: 'Clock skew across nodes, long GC pauses outlasting TTL, or deleting someone else’s lock without matching owner_id.'
    },
    tools: ['etcd Leases', 'ZooKeeper', 'PostgreSQL Advisory Locks', 'Redis SET NX PX + Lua'],
    deepDive: 'Martin Kleppmann’s famous critique of Redlock highlights a core truth: if you only need <strong>efficiency</strong> (avoiding duplicate expensive work), a single Redis node with <code>SET NX PX</code> is simple and fine. If you need <strong>correctness</strong> (no data corruption), you need consensus (etcd/ZK/Postgres) AND fencing tokens validated by the destination store.',
    quiz: {
      q: 'Worker A holds a Redis lock with a 10s TTL, freezes for 15s (GC pause), and wakes up to write to storage—after Worker B already got the lock and wrote. What guarantees storage rejects Worker A’s stale write?',
      options: [
        'Increasing the Redis lock TTL to 20s',
        'A monotonically increasing Fencing Token issued by the lock service and checked by the storage server',
        'Checking if the lock exists in Redis 1ms before writing'
      ],
      answer: 1,
      explain: 'A process can pause right after checking Redis. Only a monotonic fencing token verified by the storage server atomically rejects stale writes from expired lock holders.'
    }
  },
  {
    id: 'consensus-raft',
    num: 29,
    module: 'm6',
    level: 'Advanced',
    readTime: '95s',
    title: 'Consensus, Quorum & Raft Leader Election',
    tldr: 'Consensus algorithms (Raft/Paxos) keep metadata and cluster state strongly consistent across crashes by requiring a strict majority (quorum) for every decision.',
    hook: 'A network split cuts your 4-node cluster into 2 nodes on the left and 2 nodes on the right. Without majority quorum rules, BOTH sides elect a leader ("Split-Brain") and corrupt your data.',
    labId: 'lab-raft',
    visualLabel: 'Live Raft Quorum Simulator',
    beats: [
      { head: 'Why Odd Cluster Sizes (3 or 5 Nodes)', body: 'A quorum is ⌊N/2⌋ + 1. A 3-node cluster tolerates 1 failure (quorum=2). A 4-node cluster ALSO tolerates only 1 failure (quorum=3)—adding a 4th node actually lowers availability! Always run 3 or 5 nodes.' },
      { head: 'Raft Leader Election (Terms & Heartbeats)', body: 'Leader sends periodic heartbeats. If a follower’s randomized election timeout expires, it increments the Term, becomes Candidate, and asks for votes. First to win majority becomes Leader—randomized timeouts break ties.' },
      { head: 'Replicated Log Commit', body: 'Leader appends writes to its log and replicates to followers. Once a majority ACKs, the entry is committed and safe even if the leader immediately crashes.' }
    ],
    tradeoffs: {
      use: 'Managed consensus stores (etcd, ZooKeeper, Consul) for cluster membership, leader election, distributed config, and small critical metadata.',
      avoid: 'Implementing Raft/Paxos yourself in production or pushing high-throughput bulk app data through etcd (consensus has 2× RTT coordination overhead).',
      breaks: 'Losing majority (e.g., 2 of 3 nodes down) halts ALL writes intentionally to guarantee zero split-brain; disk fsync stalls trigger unnecessary leader elections.'
    },
    tools: ['etcd (Kubernetes)', 'ZooKeeper', 'Consul', 'CockroachDB / TiKV (Multi-Raft)'],
    deepDive: 'How do distributed SQL databases (Spanner, CockroachDB, TiKV) scale past one Raft group? <strong>Multi-Raft</strong>: they split data into thousands of 64 MB ranges, each running its own tiny 3-node Raft group—so leadership and write throughput spread across the entire cluster!',
    quiz: {
      q: 'Why is a 5-node Raft cluster strongly preferred over a 4-node cluster?',
      options: [
        '4-node clusters cannot elect a leader at all',
        'A 4-node cluster needs 3 nodes for quorum (tolerating 1 failure, same as 3 nodes) whereas 5 nodes also needs 3 for quorum (tolerating 2 failures!)',
        'Raft only works with prime numbers'
      ],
      answer: 1,
      explain: 'Quorum for N=4 is 3 (1 fault tolerance); Quorum for N=5 is ALSO 3 (2 fault tolerance). An even node count adds failure surface and replication cost without improving fault tolerance.'
    }
  },
  {
    id: 'distributed-transactions-saga',
    num: 30,
    module: 'm6',
    level: 'Advanced',
    readTime: '90s',
    title: 'Distributed Transactions: 2PC vs. Saga Pattern',
    tldr: 'Avoid blocking locks across microservices (2PC); model multi-service workflows as Sagas—local transactions paired with explicit compensating actions on failure.',
    hook: 'Booking a trip calls Flights, Hotels, and Payments microservices. Flight and Hotel succeed, then Payment declines—how do you cleanly unwind across 3 separate databases?',
    visualLabel: '2PC vs Saga Orchestration',
    beats: [
      { head: 'Two-Phase Commit (2PC)', body: 'Phase 1 (Prepare): coordinator asks all DBs to lock rows and vote YES/NO. Phase 2 (Commit/Abort): commits all if unanimous. Guarantees atomic ACID—but holds locks across network RTTs and blocks indefinitely if the coordinator crashes mid-commit!' },
      { head: 'Saga Pattern (Local Tx + Compensations)', body: 'Break the workflow into sequential local ACID transactions: T1 (Reserve Flight) → T2 (Reserve Hotel) → T3 (Charge Card). If T3 fails, execute semantic undo actions: C2 (Cancel Hotel) → C1 (Cancel Flight).' },
      { head: 'Choreography vs. Orchestration', body: 'Choreography: services react to each other’s events (simple for 2–3 steps, spaghetti for 6+). Orchestration: a central durable workflow engine (Temporal) drives steps, retries, timeouts, and compensations.' }
    ],
    tradeoffs: {
      use: 'Saga Orchestration (Temporal / Step Functions) for multi-service checkout, travel booking, and onboarding workflows; 2PC only inside tightly coupled distributed DB engines (Spanner/CockroachDB).',
      avoid: 'Assuming Sagas give Isolation—intermediate states ("Reserved") are visible to other users! Design domain states explicitly (PENDING → CONFIRMED / CANCELLED).',
      breaks: 'Compensating actions MUST be idempotent and retryable forever—if CancelHotel fails permanently, you leak inventory.'
    },
    tools: ['Temporal', 'AWS Step Functions', 'Outbox + Kafka', 'Spanner (2PC + Paxos)'],
    deepDive: 'Sagas intentionally trade <strong>Isolation</strong> (the "I" in ACID) for availability and zero cross-service locking. To prevent dirty reads from breaking UX, use <strong>Semantic Locks</strong>: mark records as <code>APPROVAL_PENDING</code> during the Saga so other workflows know the state is in-flight.',
    quiz: {
      q: 'What is the biggest operational downside of Two-Phase Commit (2PC) across independent microservices?',
      options: [
        'It cannot roll back failed transactions',
        'It holds database locks across network calls and is a blocking protocol—if the coordinator crashes after Prepare, participants stay stuck holding locks',
        'It requires Kafka'
      ],
      answer: 1,
      explain: '2PC holds locks while waiting on remote nodes and blocks if the coordinator dies mid-protocol. Sagas avoid cross-service locks by using local transactions + compensating actions.'
    }
  },
  {
    id: 'probabilistic-structures',
    num: 31,
    module: 'm6',
    level: 'Intermediate',
    readTime: '80s',
    title: 'Probabilistic Data Structures: Bloom Filters & HyperLogLog',
    tldr: 'Trade 1–2% bounded error to shrink gigabytes of exact sets into kilobytes of blazing-fast RAM.',
    hook: 'Checking if a username is taken or counting unique visitors across 500M daily events using exact HashSets requires 40 GB of RAM per query.',
    visualLabel: 'Bloom Filter Bit Array',
    beats: [
      { head: 'Bloom Filter (Membership in Tiny RAM)', body: 'A bit array + k hash functions. Insert sets k bits to 1. Lookup checks those k bits: if ANY bit is 0 → DEFINITELY NOT in set (0% false negatives!). If all 1 → PROBABLY in set (~1% false positives, just check DB).' },
      { head: 'Where Bloom Filters Shine', body: 'LSM-Tree SSTables (skip disk reads for missing keys), stopping Cache Penetration, web crawlers ("already crawled URL?"), and malicious URL checks in browsers (~10 bits per element for 1% FP!).' },
      { head: 'HyperLogLog & Count-Min Sketch', body: 'HyperLogLog estimates unique cardinality (e.g., 100M unique viewers) with ~0.81% error using just 12 KB of fixed RAM (Redis PFADD/PFCOUNT)! Count-Min Sketch estimates heavy-hitter frequencies (top-K trending queries).' }
    ],
    tradeoffs: {
      use: 'Bloom Filters as a cheap pre-filter before expensive disk/DB calls; HyperLogLog for unique visitor dashboards.',
      avoid: 'Standard Bloom Filters when you need frequent deletions (clearing a bit breaks other keys—use Counting Bloom or Cuckoo Filter) or when 1% error is unacceptable (billing/auth).',
      breaks: 'Overfilling a Bloom Filter beyond its designed capacity turns almost every bit to 1, driving false-positive rates toward 100%.'
    },
    tools: ['RedisBloom', 'Redis HyperLogLog (PFADD)', 'RocksDB SSTable Bloom', 'Count-Min Sketch'],
    deepDive: 'The math is astonishing: storing <strong>100 million</strong> 64-byte URLs in an exact HashSet takes <code>~6.4 GB</code>. A Bloom Filter for 100M items at 1% false-positive rate takes only <code>~114 MB</code> (~9.6 bits/item). And HyperLogLog counts 100M unique items in <strong>12 KB</strong>!',
    quiz: {
      q: 'A Bloom Filter in front of your user database returns "NO" for username "alex_99". What do you know for certain?',
      options: [
        'alex_99 is definitely NOT in the database—you can skip the DB lookup completely',
        'There is a 1% chance alex_99 is actually in the database',
        'You still must query the database to be sure'
      ],
      answer: 0,
      explain: 'Bloom Filters have ZERO false negatives: a "NO" is 100% guaranteed absent. Only a "MAYBE YES" requires checking the database.'
    }
  }
);

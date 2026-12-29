window.SYS_SHORTS_DATA = window.SYS_SHORTS_DATA || [];

window.SYS_SHORTS_DATA.push(
  {
    id: 'monolith-vs-microservices',
    num: 32,
    module: 'm7',
    level: 'Core',
    readTime: '85s',
    title: 'Monolith vs. Microservices & Service Discovery',
    tldr: 'Start with a Modular Monolith; split into Microservices only when team boundaries or independent scaling needs justify network latency and ops overhead.',
    hook: 'A 6-person startup launched with 22 microservices. Shipping one simple feature now requires 5 pull requests, distributed tracing, and breaks when any of 8 staging pods fails.',
    visualLabel: 'Modular Monolith vs Microservices',
    beats: [
      { head: 'Modular Monolith First', body: 'One deployable binary with strict internal module boundaries. Zero network serialization, trivial local debugging, single-DB ACID transactions, and instant refactoring.' },
      { head: 'When Microservices Pay Off', body: 'Independent team deployments (Conway’s Law, 30+ engineers), distinct scaling profiles (GPU ML inference vs lightweight Auth), or blast-radius/tech-stack isolation. Migrate gradually with the Strangler Fig pattern.' },
      { head: 'Service Discovery & Mesh', body: 'In dynamic container fleets (K8s), IPs change constantly. Services find peers via DNS/Registry (CoreDNS, Consul) or a Sidecar Service Mesh (Envoy/Istio) handling mTLS, retries, and telemetry.' }
    ],
    tradeoffs: {
      use: 'Modular Monolith until org size or asymmetric resource scaling hurts; Strangler Fig to carve out high-pain domains one by one.',
      avoid: 'Distributed Monoliths—microservices that share the same database tables or must always be deployed together (worst of both worlds!).',
      breaks: 'Chatty microservice chains multiply tail latency and failure modes; breaking schema changes across services cause silent prod bugs.'
    },
    tools: ['Kubernetes CoreDNS', 'Envoy / Istio', 'Consul', 'Strangler Fig Pattern'],
    deepDive: 'The golden rule of microservice boundaries: <strong>Database-per-Service</strong>. If Service A directly runs SQL queries against Service B’s tables, you don’t have microservices—you have a tightly coupled distributed monolith where neither team can safely run a schema migration.',
    quiz: {
      q: 'Two microservices share the same PostgreSQL tables directly and must be deployed in lockstep whenever a column changes. What antipattern is this?',
      options: [
        'Strangler Fig pattern',
        'A Distributed Monolith — all the network complexity of microservices with none of the independent deployability',
        'CQRS'
      ],
      answer: 1,
      explain: 'Sharing a database across services couples their schemas and deployments while adding network hops. Own data behind clear APIs/events—or keep them in one modular monolith.'
    }
  },
  {
    id: 'resiliency-patterns',
    num: 33,
    module: 'm7',
    level: 'Core',
    readTime: '95s',
    title: 'Resiliency: Timeouts, Circuit Breakers & Bulkheads',
    tldr: 'Dependencies WILL hang—bound every call with strict timeouts, trip a Circuit Breaker to fail fast, and isolate resource pools with Bulkheads.',
    hook: 'A third-party shipping API stopped responding (not returning 500—just hanging forever). Within 45 seconds, all 200 threads in your checkout service were stuck waiting, crashing your entire storefront.',
    labId: 'lab-circuit-breaker',
    visualLabel: 'Live Circuit Breaker Lab',
    beats: [
      { head: 'Strict Timeouts (Every Network Call!)', body: 'Never leave default infinite/60s timeouts. Set tight connect + read timeouts (e.g., 200ms–2s) based on downstream p99 so dead peers cannot hijack threads forever.' },
      { head: 'Circuit Breaker (Closed → Open → Half-Open)', body: 'Tracks downstream error/timeout rate. When failures exceed threshold (e.g., 50%), it trips OPEN and fails fast in <1ms (returning fallback/cached value), giving the sick service breathing room. After cooldown, HALF-OPEN sends a few probe requests to test recovery.' },
      { head: 'Bulkhead Isolation', body: 'Like watertight compartments on a ship: give Shipping API its own small thread/connection pool (say 20 slots) separate from Payments (100 slots). If Shipping hangs, ONLY Shipping degrades—Payments stays 100% healthy.' }
    ],
    tradeoffs: {
      use: 'Timeouts on 100% of external/internal RPCs; Bulkheads + Circuit Breakers around slow or flaky downstream dependencies.',
      avoid: 'Retrying non-idempotent requests blindly or setting upstream timeouts shorter than downstream retry budgets (wasting work on dead callers).',
      breaks: 'Overly sensitive circuit breakers flapping open/closed on minor blips; missing fallbacks turning degraded UX into blank error screens.'
    },
    tools: ['Resilience4j', 'Polly (.NET)', 'Envoy Outlier Detection', 'Hystrix Patterns'],
    deepDive: 'Remember: a <strong>slow</strong> dependency is 10× more dangerous than a <strong>dead</strong> dependency! A dead server returns TCP RST immediately (fast fail). A slow/hanging server holds open sockets, threads, and DB connections across your entire fleet until everything collapses in a cascading failure.',
    quiz: {
      q: 'Your Product Page calls Reviews API (slow, hanging for 30s) and Pricing API (healthy, 10ms). Both share the same 100-thread HTTP pool, so Pricing starts timing out too. Which two patterns immediately prevent Reviews from killing Pricing?',
      options: [
        'Aggressive timeouts + Bulkhead isolation (separate thread/connection pools) + Circuit Breaker with graceful fallback',
        'Increasing the shared pool timeout to 120 seconds',
        'Removing timeouts so Reviews requests eventually finish'
      ],
      answer: 0,
      explain: 'Tight timeouts cap thread lockup, Bulkheads guarantee Reviews can never exhaust Pricing’s threads, and a Circuit Breaker stops hammering Reviews while serving a graceful fallback.'
    }
  },
  {
    id: 'ha-failover-multiregion',
    num: 34,
    module: 'm7',
    level: 'Intermediate',
    readTime: '85s',
    title: 'High Availability, Failover & Multi-Region',
    tldr: 'Start with Multi-AZ in one region (covers 99.95%+); move to Multi-Region Active–Passive or Active–Active only when RTO/RPO or global latency justify the complexity.',
    hook: 'An entire cloud region (us-east-1) went dark. Your disaster recovery plan existed only in a wiki doc—and took 6 hours of manual panic to bring up.',
    visualLabel: 'Active-Passive vs Active-Active',
    beats: [
      { head: 'RTO vs. RPO (Define These First!)', body: 'RTO (Recovery Time Objective): max acceptable downtime. RPO (Recovery Point Objective): max acceptable data loss (e.g., 5s of async replication). Lower RTO/RPO = exponentially higher cost.' },
      { head: 'Active–Passive (Warm Standby)', body: 'One primary region serves live traffic; secondary region stays warm receiving async DB replication. Simple consistency (no write conflicts!), RTO = minutes, small RPO window.' },
      { head: 'Active–Active (Multi-Region) & Cell Architecture', body: 'All regions serve reads AND writes simultaneously (GeoDNS routes users to closest region). Lowest latency & near-zero RTO—but requires multi-leader conflict resolution or home-region user pinning (Cell/Deployment Stamp architecture).' }
    ],
    tradeoffs: {
      use: 'Multi-AZ for almost all production apps; Active–Passive for disaster recovery; Home-Region Pinning (Cells) for truly global apps (Slack, Shopify, AWS).',
      avoid: 'Untested failover playbooks (an untested backup/failover WILL fail during an outage) or cross-region synchronous writes for latency-sensitive apps.',
      breaks: 'Cold caches in the failover region instantly melting the standby DB during cutover; split-brain if old primary resumes accepting writes.'
    },
    tools: ['Multi-AZ RDS/Aurora', 'AWS Route 53 Failover', 'Cell-Based Architecture', 'CockroachDB Geo-Partitioning'],
    deepDive: 'How do global giants avoid messy multi-leader DB conflicts? <strong>Cell / Geo-Pinning</strong>: EU users’ data lives natively in Frankfurt, US users’ data lives in Virginia. Each user has ONE home region for strong consistency + local latency, while disaster failover shifts cells cleanly.',
    quiz: {
      q: 'You have an Active–Passive setup across US-East and US-West with asynchronous DB replication lagging by ~3 seconds, and automated failover takes ~2 minutes. What are your approximate RPO and RTO?',
      options: [
        'RPO ≈ 3 seconds (max data loss), RTO ≈ 2 minutes (max downtime)',
        'RPO ≈ 2 minutes, RTO ≈ 3 seconds',
        'RPO = 0, RTO = 0'
      ],
      answer: 0,
      explain: 'RPO (Recovery Point Objective) measures how much recent data can be lost (~3s of unreplicated async writes); RTO (Recovery Time Objective) measures how long recovery takes (~2 minutes).'
    }
  },
  {
    id: 'cqrs-event-sourcing',
    num: 35,
    module: 'm7',
    level: 'Advanced',
    readTime: '85s',
    title: 'CQRS & Event Sourcing (And When It’s Overkill)',
    tldr: 'CQRS separates write and read models so each scales independently; Event Sourcing stores immutable event history instead of mutating current state.',
    hook: 'Auditors demand to know the exact sequence of changes that produced Account #992’s balance last Tuesday at 14:03—not just whatever value is currently in the row.',
    visualLabel: 'CQRS + Event Store Flow',
    beats: [
      { head: 'CQRS (Command Query Responsibility Segregation)', body: 'Commands (writes) hit a normalized transactional store; Queries (reads) hit purpose-built denormalized read views (Elasticsearch, Redis, ClickHouse) updated asynchronously via events.' },
      { head: 'Event Sourcing', body: 'Instead of UPDATE balance = 70, append immutable facts: AccountOpened(100), MoneyWithdrawn(30). Current state is reconstructed by replaying events (accelerated by periodic snapshots).' },
      { head: 'You Can Use CQRS Without Event Sourcing!', body: 'Many teams pair CQRS with standard CRUD + CDC (Debezium → Elasticsearch/ClickHouse) to get fast reads without taking on event schema versioning headaches.' }
    ],
    tradeoffs: {
      use: 'Event Sourcing for financial ledgers, audit-heavy compliance, Git-like history/time-travel; CQRS when read and write shapes/scales diverge dramatically.',
      avoid: 'Using Event Sourcing for standard CRUD apps (user profiles, blog posts)—event schema evolution, GDPR deletes, and eventual consistency add huge friction.',
      breaks: 'Eventual consistency lag between Command and Read view confuses users ("I created an item and it’s not in my list yet!"); unversioned event schemas break old replays.'
    },
    tools: ['EventStoreDB / Kurrent', 'Kafka + Projections', 'Postgres + Debezium (CQRS)', 'Snapshots'],
    deepDive: 'With Event Sourcing, <strong>schema evolution</strong> is your hardest long-term challenge: you can never just run <code>ALTER TABLE</code> on 500M immutable historical events. You need <em>upcasters</em> (translators that upgrade v1 events to v2 on the fly during replay) and periodic <em>snapshots</em> so replaying 100k events doesn’t take seconds.',
    quiz: {
      q: 'What is the main UX/consistency trade-off introduced by asynchronous CQRS?',
      options: [
        'Writes become 10× slower because every write updates all search indexes synchronously',
        'Eventual consistency lag: after a Command succeeds, the Read model may briefly show stale data until the projection catches up',
        'CQRS cannot use relational databases'
      ],
      answer: 1,
      explain: 'Because the read projection updates asynchronously from events/CDC, there is a brief lag window before writes appear in read queries. Return the new state in the Command response or update UI optimistically.'
    }
  },
  {
    id: 'performance-antipatterns',
    num: 36,
    module: 'm7',
    level: 'Core',
    readTime: '90s',
    title: 'Performance Antipatterns & Retry Storms',
    tldr: 'Spot the top production killers early: Retry Storms, N+1 Chatty I/O, Noisy Neighbors, and Unbounded Queries.',
    hook: 'Your DB blipped for 4 seconds. 50,000 clients all retried simultaneously at t+1s, t+2s, t+4s—turning a 4-second hiccup into a 45-minute total meltdown.',
    labId: 'lab-retry-storm',
    visualLabel: 'Retry Storm vs Jitter Lab',
    beats: [
      { head: 'Retry Storm → Fix with Exponential Backoff + Full Jitter', body: 'Synchronized retries amplify load 3–10× right when a server is trying to recover. Multiply wait time exponentially AND randomize with Full Jitter (random(0, min(cap, base * 2^attempt))) + cap retry budgets (~10% of traffic).' },
      { head: 'Chatty I/O & N+1 Queries', body: 'Fetching 100 orders then looping 100 separate SQL/RPC calls for each customer adds 100 network RTTs. Batch with WHERE id IN (...), JOINs, or DataLoader.' },
      { head: 'Noisy Neighbor & Unbounded Payloads', body: 'One giant tenant saturates shared queues/DB pools (fix: per-tenant rate limits & shuffle sharding). Never ship unpaginated SELECT * endpoints—use cursor-based pagination (WHERE id > last_id LIMIT 50) instead of slow OFFSET 100000.' }
    ],
    tradeoffs: {
      use: 'Full Jitter on all retries, cursor pagination for deep feeds, batching/DataLoader for fan-out reads, and per-tenant quotas.',
      avoid: 'Nested retries across multiple microservice layers (3 retries × 3 retries × 3 retries = 27× load amplification at the database!).',
      breaks: 'OFFSET 500000 in SQL forces the DB to scan and discard 500,000 rows on every page turn—slow and shifts rows when new items insert.'
    },
    tools: ['Exponential Backoff + Full Jitter', 'Cursor Pagination', 'DataLoader', 'Shuffle Sharding'],
    deepDive: 'Beware <strong>Layered Retry Amplification</strong>: if Browser retries 3×, API Gateway retries 3×, Order Service retries 3×, and Payment Client retries 3×, a single struggling DB receives <code>3^4 = 81 requests</code> for one user click! Retry only at ONE layer (ideally closest to the user or with strict retry budgets).',
    quiz: {
      q: 'Why does adding "Full Jitter" to Exponential Backoff prevent Retry Storms far better than plain Exponential Backoff alone?',
      options: [
        'It eliminates retries completely',
        'Plain exponential backoff still causes thousands of clients that failed together to retry in synchronized waves; jitter spreads retries randomly across time',
        'Jitter compresses HTTP headers'
      ],
      answer: 1,
      explain: 'If 10,000 requests fail at t=0, plain exponential backoff slams the server again together at t=1s, t=2s, t=4s. Random jitter flattens those synchronized spikes into smooth recoverable load.'
    }
  },
  {
    id: 'observability',
    num: 37,
    module: 'm7',
    level: 'Core',
    readTime: '80s',
    title: 'Observability: Logs, Metrics, Traces & SLOs',
    tldr: 'You cannot scale or debug what you cannot see—pair Metrics (what’s broken), Distributed Traces (where it’s slow), and Structured Logs (why it failed).',
    hook: 'Checkout p99 spiked from 120ms to 4.5 seconds across 12 microservices. Without distributed tracing, engineers spend 2 hours grepping logs on 40 servers guessing which hop is slow.',
    visualLabel: '3 Pillars + RED/USE',
    beats: [
      { head: 'The Three Pillars', body: 'Metrics (cheap aggregated time-series: QPS, error %, p99 latency — great for alerts/dashboards). Traces (request waterfall across services via trace_id — finds the exact slow hop). Structured Logs (JSON context with trace_id — root-cause details).' },
      { head: 'RED & USE Methods', body: 'For services, monitor RED: Rate (QPS), Errors (%), Duration (p50/p95/p99). For infrastructure (CPU, DB, Disk), monitor USE: Utilization, Saturation (queue depth), Errors.' },
      { head: 'SLIs, SLOs & Alerting on Symptoms', body: 'Alert on user-impacting SLO burn rate (e.g., "5xx > 1% burning error budget"), NOT noisy causes like "CPU > 80%" on a single healthy pod—preventing pager fatigue.' }
    ],
    tradeoffs: {
      use: 'OpenTelemetry for vendor-neutral instrumentation; head/tail sampling (e.g., sample 1% of healthy traces, 100% of errors and slow >1s traces!).',
      avoid: 'High-cardinality labels (like user_id or request_id) inside Prometheus metric tags—it explodes time-series memory and crashes your metrics server!',
      breaks: 'Logging every request body at INFO level at 50k QPS costs more than your actual compute fleet and leaks PII.'
    },
    tools: ['OpenTelemetry', 'Prometheus + Grafana', 'Jaeger / Tempo', 'Datadog / Honeycomb'],
    deepDive: '<strong>Tail-Based Sampling</strong> is a huge observability win: instead of blindly dropping 99% of traces at the start (missing rare bugs), buffer spans briefly in an OpenTelemetry Collector and keep <code>100% of error traces + slow p99 traces</code> while sampling only 1% of fast 200 OKs.',
    quiz: {
      q: 'Why should you NEVER put user_id or order_id as a label/tag on a Prometheus metric?',
      options: [
        'Prometheus only accepts numeric strings',
        'Unbounded high-cardinality labels create millions of distinct time series, exploding RAM and crashing the metrics backend (put IDs in logs/traces instead)',
        'Labels cannot be queried in Grafana'
      ],
      answer: 1,
      explain: 'Metrics engines index every unique label combination as a separate time series. Keep metric labels low-cardinality (endpoint, status_code, region) and put high-cardinality IDs in traces and structured logs.'
    }
  },
  {
    id: 'case-url-shortener',
    num: 38,
    module: 'm8',
    level: 'Core',
    readTime: '90s',
    title: 'Case Study: URL Shortener (bit.ly)',
    tldr: 'Classic 100:1 read-heavy design: Base62 unique IDs (Snowflake/KGS), Redis + CDN edge caching, and 301 vs 302 redirect trade-offs.',
    hook: 'Design a URL shortener handling 100M new URLs/month and 10B redirects/month (~4,000 read QPS, ~40 write QPS) with <20ms p99 redirect latency.',
    visualLabel: 'URL Shortener Architecture',
    beats: [
      { head: 'Short Code Generation (7 chars = 3.5 Trillion URLs)', body: 'Base62 ([a-zA-Z0-9]) of 7 chars yields 62^7 ≈ 3.5 trillion unique codes. Generate collision-free IDs via distributed counter ranges (Redis/Zookeeper allocating blocks of 10k IDs per app server) or Snowflake IDs—avoiding random-hash collision loops.' },
      { head: 'Read Path Optimization (100:1 Read:Write)', body: '99% of redirects hit hot URLs. Cache shortCode → longUrl in Redis (and CDN edge for ultra-viral links), backed by a simple KV or sharded SQL table (500 bytes × 1.2B/yr ≈ 600 GB/yr — tiny!).' },
      { head: '301 Permanent vs. 302 Temporary Redirect', body: '301 lets browsers/CDNs cache the redirect (lowest server load, fastest UX—but you LOSE click analytics!). 302 forces hits through your server so you can count clicks asynchronously via Kafka.' }
    ],
    tradeoffs: {
      use: '302 + Redis + async Kafka click pipeline when analytics matter; 301 when pure speed and minimal server cost win.',
      avoid: 'Using sequential raw auto-increment IDs without scrambling (competitors can trivially guess your daily volume and scrape every link!).',
      breaks: 'Synchronous SQL UPDATE clicks = clicks + 1 on every redirect—turns a fast read-heavy system into a primary-DB write bottleneck!'
    },
    tools: ['Base62 / KGS', 'Redis Cache', 'DynamoDB / Postgres', 'Kafka Async Analytics'],
    deepDive: 'To prevent competitors from enumerating sequential IDs while keeping zero collisions, allocate counter ranges and pass each integer through a fast reversible <strong>bijection / Feistel cipher</strong> (or bit-permutation + secret salt) before Base62-encoding—guaranteed unique, non-sequential, and O(1) with zero DB collision checks!',
    quiz: {
      q: 'If you want accurate real-time click analytics on every short URL visit without slowing down redirects, which design is best?',
      options: [
        'Return HTTP 301 so browsers cache the redirect and update SQL synchronously',
        'Return HTTP 302 from Redis cache, and asynchronously push click events to Kafka for background aggregation',
        'Query PostgreSQL and run UPDATE clicks = clicks + 1 before sending the redirect'
      ],
      answer: 1,
      explain: 'HTTP 302 ensures requests pass through your service (301 gets cached by browsers, hiding repeat clicks), Redis keeps redirect latency <5ms, and Kafka decouples analytics writes from the hot read path.'
    }
  },
  {
    id: 'case-rate-limiter',
    num: 39,
    module: 'm8',
    level: 'Intermediate',
    readTime: '85s',
    title: 'Case Study: Distributed Rate Limiter',
    tldr: 'Place rate limiting at the API Gateway, backed by Redis + atomic Lua scripts, local rule caching, and clear fail-open/fail-closed behavior.',
    hook: 'Design a global rate limiter for 500k QPS across 100 API gateway nodes that enforces per-user and per-API-key quotas with <2ms added latency.',
    visualLabel: 'Gateway + Redis Lua Limiter',
    beats: [
      { head: 'Placement & Rule Distribution', body: 'Run as middleware inside the API Gateway / Envoy sidecar (reject abusive traffic before it reaches backend services). Cache rate-limit rules locally in gateway memory, refreshed via config pub/sub.' },
      { head: 'Atomic Execution with Redis Lua', body: 'Standard GET → check → INCR across 100 gateways has a race condition allowing over-limit bursts. Bundle the Token Bucket or Sliding Window check-and-update in a single atomic Redis Lua script (executes single-threaded in <0.5ms).' },
      { head: 'Multi-Region & Resilience', body: 'Shard Redis by user_id/api_key. For multi-region active-active, sync counters asynchronously across regions (accepting slight temporary overshoot) rather than paying 150ms cross-continent RTT on every API call!' }
    ],
    tradeoffs: {
      use: 'Redis Cluster + Lua + HTTP 429 with X-RateLimit-Remaining and Retry-After headers; local token batching at extreme QPS.',
      avoid: 'Cross-region synchronous locking for rate limits—adds unacceptable latency to every legitimate user request.',
      breaks: 'Hot key (one DDoS IP hitting 1M QPS onto one Redis shard) — mitigate with L1 in-memory blocklist at the edge/WAF before Redis.'
    },
    tools: ['API Gateway / Envoy', 'Redis Cluster + Lua', 'HTTP 429 Headers', 'Edge WAF'],
    deepDive: 'A great detail that separates senior answers: when a single malicious IP exceeds its limit and keeps hammering at 100k QPS, cache a short <strong>local 5-second deny entry</strong> inside the gateway’s own RAM so subsequent rejected packets don’t even touch Redis!',
    quiz: {
      q: 'Why must a distributed Redis rate limiter use a Lua script (or atomic command) instead of doing GET count, checking in app code, then calling INCR?',
      options: [
        'Redis does not support GET and INCR from the same client',
        'Between GET and INCR, dozens of concurrent requests from other gateway pods can read the same old count and slip past the quota (race condition)',
        'Lua scripts bypass TCP completely'
      ],
      answer: 1,
      explain: 'Because Redis executes each Lua script atomically without interleaving other commands, read-check-update happens as one indivisible operation.'
    }
  },
  {
    id: 'case-realtime-chat',
    num: 40,
    module: 'm8',
    level: 'Intermediate',
    readTime: '95s',
    title: 'Case Study: Real-Time Chat (WhatsApp / Slack)',
    tldr: 'Stateful WebSocket gateways + Redis Pub/Sub routing + LSM-tree message storage (Cassandra/Scylla) + Snowflake IDs for causal ordering.',
    hook: 'Design a chat system for 50M DAU supporting 1-on-1 & group chats, instant delivery, online presence, and offline push notifications.',
    visualLabel: 'Stateful Chat Gateway Architecture',
    beats: [
      { head: 'Stateful WebSocket Tier + Session Directory', body: 'Users hold persistent WebSocket connections to Chat Gateway servers (each holds ~200k–500k sockets). A Redis mapping stores user_id → gateway_server_id so Server A knows where to route a message destined for User B on Server C (via Redis Pub/Sub or internal gRPC).' },
      { head: 'Storage & Message Ordering', body: 'Chat is write-heavy and append-only: store in an LSM-tree Wide-Column DB (Cassandra/ScyllaDB) partitioned by channel_id, clustered by time-sortable Snowflake message_id (gives chronological pagination + range sync on reconnect).' },
      { head: 'Offline Delivery & Presence Heartbeats', body: 'If User B has no active gateway entry, trigger Push Notification (APNs/FCM); when B reconnects, client syncs messages where message_id > last_seen_id. Track online presence with lightweight heartbeats + 30s Redis TTL (fan-out presence lazily only to active viewers, not all 500 friends!).' }
    ],
    tradeoffs: {
      use: 'WebSockets for chat delivery; REST/HTTP for profile edits, history search, and media uploads (to S3 via pre-signed URLs!).',
      avoid: 'Using client timestamps for message ordering (clocks drift wildly)—assign monotonic Snowflake IDs per channel on the server.',
      breaks: 'Giant group chats (100k members) melt naive fan-out; presence storms when everyone reconnects after a deploy.'
    },
    tools: ['WebSockets', 'Redis Pub/Sub / Presence', 'Cassandra / ScyllaDB', 'Snowflake IDs', 'APNs/FCM'],
    deepDive: 'Look at the two group-chat patterns: small groups (<500 members, WhatsApp) fan out messages directly to each member’s inbox/gateway; massive Slack/Discord channels use a shared <code>channel_id</code> partition where online subscribers listen to the channel topic and pull history by <code>last_message_id</code>.',
    quiz: {
      q: 'User A is connected via WebSocket to Chat Gateway #4, and User B is connected to Chat Gateway #19. How does Gateway #4 deliver A’s message to B in real time?',
      options: [
        'User A’s browser opens a direct TCP socket to User B’s phone',
        'Gateway #4 persists the message, looks up B’s active gateway (#19) in Redis, and forwards the message to Gateway #19 via internal pub/sub or RPC',
        'Gateway #19 polls the SQL database every 100ms for all 500k connected users'
      ],
      answer: 1,
      explain: 'A Redis session registry (or per-user pub/sub channel) lets Gateway #4 route the message directly to whichever stateful gateway holds User B’s live socket.'
    }
  },
  {
    id: 'case-news-feed',
    num: 41,
    module: 'm8',
    level: 'Intermediate',
    readTime: '95s',
    title: 'Case Study: Social News Feed (Fan-Out Hybrid)',
    tldr: 'Pre-compute timelines on write (Fan-out-on-Write) for normal users, pull dynamically on read (Fan-out-on-Read) for mega-celebrities—the Hybrid model.',
    hook: 'Your Fan-out-on-Write feed worked smoothly at 10k users—until a celebrity with 50M followers posted a photo, queuing 50M Redis writes and delaying everyone’s feed by 12 minutes.',
    labId: 'lab-fanout',
    visualLabel: 'Hybrid Fan-Out Simulator',
    beats: [
      { head: 'Fan-Out on Write (Push Model)', body: 'When Alice (500 followers) posts, background workers push post_id into each follower’s pre-computed Redis timeline list. Reading a feed is an instant O(1) Redis read (<10ms)! Downside: melts down for celebrities with millions of followers (hotkey / write amplification).' },
      { head: 'Fan-Out on Read (Pull Model)', body: 'Posting is a single O(1) write. When Bob opens the app, the Feed Service fetches recent posts from everyone Bob follows and merges/ranks them live. Zero celebrity write problem, but slow read latency when following 1,000+ accounts.' },
      { head: 'The Hybrid Solution (Twitter/X, Instagram)', body: 'Regular users (<10k–50k followers) → Fan-out on Write into followers’ Redis feeds. Mega-celebrities → do NOT fan out! On read, merge Bob’s pre-computed Redis feed with the latest posts from the few celebrities Bob follows.' }
    ],
    tradeoffs: {
      use: 'Hybrid Fan-out for social feeds with power-law follower distributions; store only post_ids in feed caches and hydrate full post/media objects from a post cache + CDN.',
      avoid: 'Fanning out to inactive users who haven’t opened the app in 30 days (huge wasted Redis RAM!).',
      breaks: 'Storing full JSON post bodies inside every follower’s feed list (if author edits or deletes a post, you’d have to update millions of lists—store IDs only!).'
    },
    tools: ['Redis Sorted Sets', 'Kafka Fan-Out Workers', 'CDN Media', 'Hybrid Pull+Push'],
    deepDive: 'Notice how much RAM storing <code>post_id</code> only saves: 500 feed items × 8 bytes = <strong>4 KB per active user</strong>. For 10M daily active users, every pre-computed timeline fits in just <strong>40 GB of Redis RAM</strong>—easily served across a small cluster!',
    quiz: {
      q: 'Why does a Hybrid News Feed exclude users with >50k followers from Fan-out-on-Write?',
      options: [
        'Celebrities post too infrequently to cache',
        'Pushing 1 celebrity post into 50M followers’ caches causes massive write amplification and queue lag; pulling those few celebrity posts at read time is far cheaper',
        'Redis cannot store posts from verified accounts'
      ],
      answer: 1,
      explain: 'A user typically follows only a handful of mega-celebrities, so merging their recent posts at read time is fast, while avoiding tens of millions of background fan-out writes per post.'
    }
  },
  {
    id: 'case-payment-system',
    num: 42,
    module: 'm8',
    level: 'Advanced',
    readTime: '95s',
    title: 'Case Study: Payment & Double-Entry Ledger',
    tldr: 'Money systems demand strict invariants: idempotency keys, append-only double-entry ledgers, async PSP webhooks, and automated daily reconciliation.',
    hook: 'A user clicked "Pay Now" twice during flaky 4G, a payment gateway timed out after charging the card, and your accounting team finds $14,200 of unexplained drift at month-end.',
    visualLabel: 'Double-Entry Payment Flow',
    beats: [
      { head: 'Double-Entry Append-Only Ledger', body: 'NEVER just run UPDATE users SET balance = balance - 50. Every movement writes two balanced, immutable ledger entries inside one ACID transaction: Debit Buyer (-$50), Credit Merchant (+$50). Sum of every transaction MUST equal 0!' },
      { head: 'Idempotency + State Machine', body: 'Every payment transitions strictly through a finite state machine (INITIATED → PROCESSING → SUCCEEDED / FAILED) guarded by a client Idempotency Key (forwarded all the way to Stripe/PSP) so retries never double-charge.' },
      { head: 'Async Webhooks + Reconciliation', body: 'External PSPs can time out after succeeding. Listen to signed PSP webhooks to finalize state, AND run nightly automated Reconciliation jobs comparing your internal ledger against bank/PSP settlement files to catch any discrepancy.' }
    ],
    tradeoffs: {
      use: 'Relational ACID DB (PostgreSQL/Spanner) for the ledger, integer minor units (cents, NEVER floating-point floats!), and strict idempotency.',
      avoid: 'Storing money as IEEE-754 float/double (0.1 + 0.2 = 0.30000000000000004!) or mutating/deleting historical ledger rows (use reversing entries for refunds).',
      breaks: 'Assuming HTTP timeout from Stripe means "payment failed"—always treat unknown outcomes as PENDING and verify via webhook or status poll with the same idempotency key.'
    },
    tools: ['PostgreSQL ACID', 'Integer Minor Units (Cents)', 'Idempotency Keys', 'Reconciliation Pipeline'],
    deepDive: 'When a hot merchant account (like Uber’s platform fee account) receives 5,000 credits/sec, updating one single balance row causes extreme row-lock contention. Fix it with <strong>Sub-Account Sharding</strong>: split the hot account into 32 sub-buckets (platform_fee#0..31) written concurrently and summed periodically.',
    quiz: {
      q: 'Your Payment Service calls Stripe to charge $49.99 and gets a network timeout after 10 seconds. What should your system mark the payment status as?',
      options: [
        'FAILED immediately and tell the user to try another card',
        'PENDING / UNKNOWN — never assume failure; resolve via Stripe’s webhook or poll/retry using the exact same Idempotency Key',
        'SUCCEEDED optimistically'
      ],
      answer: 1,
      explain: 'A timeout is ambiguous—Stripe may have already captured the funds. Marking it FAILED risks double-charging; keeping it PENDING and resolving via webhook/idempotent check keeps money safe.'
    }
  },
  {
    id: 'case-media-streaming',
    num: 43,
    module: 'm8',
    level: 'Intermediate',
    readTime: '90s',
    title: 'Case Study: Media Upload & Adaptive Video Streaming',
    tldr: 'Bypass app servers with Pre-Signed S3 URLs (Valet Key), transcode asynchronously into multi-bitrate HLS/DASH chunks, and stream from CDN edge.',
    hook: 'Routing 2 GB 4K video uploads directly through your Node.js API servers saturated their network cards and RAM buffers within minutes.',
    visualLabel: 'Upload → Transcode → HLS CDN',
    beats: [
      { head: 'Direct Upload via Pre-Signed URLs (Valet Key)', body: 'Client asks API for permission → API authenticates and returns a short-lived signed S3 upload URL → Client uploads gigabytes directly to Object Storage (with multipart resumable chunks) without touching your API servers!' },
      { head: 'Async DAG Transcoding Pipeline', body: 'S3 upload completion fires an event (SQS/Kafka) into a transcoding worker fleet. Workers split video into 2–6 second segments and encode multiple resolutions/codecs (1080p, 720p, 480p, 360p) in parallel.' },
      { head: 'Adaptive Bitrate Streaming (HLS / DASH) + CDN', body: 'Output is a manifest file (.m3u8 / .mpd) + immutable video chunks stored in S3 behind a CDN. The player dynamically switches quality chunk-by-chunk as the user’s Wi-Fi/5G bandwidth fluctuates—zero rebuffering!' }
    ],
    tradeoffs: {
      use: 'Multipart Pre-Signed URLs for any upload >5 MB; HLS/DASH + CDN for smooth video playback across variable mobile networks.',
      avoid: 'Proxying large binary uploads/downloads through web app tiers or serving one monolithic 4 GB MP4 file without adaptive chunking.',
      breaks: 'Skipping virus/media validation on raw S3 uploads (always land uploads in a quarantined "raw" bucket, scan/transcode, then promote to the public CDN bucket!).'
    },
    tools: ['S3 Pre-Signed URLs', 'FFmpeg Workers', 'HLS / MPEG-DASH', 'CloudFront / Cloudflare CDN'],
    deepDive: 'Splitting a 60-minute video into independent <strong>GOP (Group of Pictures) chunks</strong> before transcoding lets 30 workers encode 2-minute slices in parallel—cutting total transcode time from 45 minutes down to under 2 minutes!',
    quiz: {
      q: 'Why do YouTube, Instagram, and S3-backed apps issue short-lived Pre-Signed URLs instead of streaming user video uploads through their backend API servers?',
      options: [
        'Backend API servers cannot receive binary HTTP payloads',
        'Direct-to-Object-Storage uploads offload massive bandwidth, memory, and connection time from the app tier while keeping auth and size/expiry policies enforced',
        'Pre-Signed URLs automatically compress 4K video into 720p'
      ],
      answer: 1,
      explain: 'This is the Valet Key pattern: the API only handles tiny auth/metadata JSON and hands the client a temporary scoped upload ticket straight to S3/GCS.'
    }
  }
);

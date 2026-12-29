window.SYS_SHORTS_MODULES = [
  { id: 'm1', num: 1, title: 'Core Trade-offs & Mental Models', shortTitle: 'Core Trade-offs' },
  { id: 'm2', num: 2, title: 'Networking, Edge & APIs', shortTitle: 'Networking & APIs' },
  { id: 'm3', num: 3, title: 'Databases & Storage Internals', shortTitle: 'Databases & Storage' },
  { id: 'm4', num: 4, title: 'Caching Mastery', shortTitle: 'Caching' },
  { id: 'm5', num: 5, title: 'Async, Queues & Event Streaming', shortTitle: 'Async & Streaming' },
  { id: 'm6', num: 6, title: 'Distributed Systems Primitives', shortTitle: 'Distributed Primitives' },
  { id: 'm7', num: 7, title: 'Reliability, Architecture & Observability', shortTitle: 'Reliability & Obs' },
  { id: 'm8', num: 8, title: 'End-to-End Case Study Shorts', shortTitle: 'Case Studies' }
];

window.SYS_SHORTS_DATA = window.SYS_SHORTS_DATA || [];

window.SYS_SHORTS_DATA.push(
  {
    id: 'vertical-vs-horizontal',
    num: 1,
    module: 'm1',
    level: 'Core',
    readTime: '75s',
    title: 'Vertical vs. Horizontal Scaling',
    tldr: 'Scale up (bigger box) for simplicity; scale out (more boxes) for unlimited capacity and fault tolerance—once your app is stateless.',
    hook: 'Your startup API just hit 100% CPU on a 64-vCPU box during a launch spike. Upgrading to 128 vCPU takes a reboot, costs 2.5x more, and still leaves a single point of failure.',
    visualLabel: 'Scale Up vs Scale Out',
    beats: [
      { head: 'Vertical (Scale Up)', body: 'Add CPU, RAM, or faster NVMe to one machine. Zero code changes, no network hops, ACID transactions stay trivial—but hits a hardware ceiling and has a single point of failure.' },
      { head: 'Horizontal (Scale Out)', body: 'Add more commodity machines behind a load balancer. Theoretically unbounded throughput and survives node crashes—but forces you to handle distributed state and network failures.' },
      { head: 'The Stateless Prerequisite', body: 'You can only scale web servers horizontally once sessions, uploaded files, and caches move out of local RAM/disk into shared stores (Redis, PostgreSQL, S3).' }
    ],
    tradeoffs: {
      use: 'Scale up databases & early-stage services first—modern single nodes handle 10k+ QPS easily. Scale out stateless API tiers early.',
      avoid: 'Prematurely sharding or distributing workloads that comfortably fit on one vertical box with a standby replica.',
      breaks: 'Sticky in-memory sessions break horizontal scaling (users log out on deploy); vertical boxes suffer hard downtime on hardware faults.'
    },
    tools: ['AWS EC2 / Auto Scaling', 'Kubernetes HPA', 'Redis Session Store', 'PostgreSQL'],
    deepDive: 'A single modern server with 64 cores, 256 GB RAM, and NVMe SSDs can serve tens of thousands of requests per second. Stack Overflow famously ran on a tiny handful of beefy vertical SQL servers for years. Scale <code>stateless compute</code> horizontally right away (it is cheap and easy), and scale <code>stateful databases</code> vertically + read replicas until you genuinely outgrow one primary.',
    quiz: {
      q: 'Your Node.js API stores user login sessions in a local JS Map(). You add 4 servers behind a load balancer and users start getting randomly logged out. Why?',
      options: [
        'Each server has its own isolated RAM, so requests routed to another node cannot see the session',
        'Load balancers strip HTTP cookies during horizontal scaling',
        'Node.js cannot run on more than one server without Kubernetes'
      ],
      answer: 0,
      explain: 'In-memory state breaks horizontal scaling. Move session state to an external shared store like Redis (or use stateless signed tokens like JWTs) so any server can handle any request.'
    }
  },
  {
    id: 'latency-vs-throughput',
    num: 2,
    module: 'm1',
    level: 'Core',
    readTime: '90s',
    title: 'Latency vs. Throughput (and Tail p99)',
    tldr: 'Latency is time for one request; throughput is requests per second. Averages hide pain—track p95 and p99 tail latency.',
    hook: 'Your dashboard proudly shows "Average latency: 42ms", yet 15% of checkout users complain the page hangs for 3+ seconds.',
    labId: 'lab-latency',
    visualLabel: 'Tail Latency Simulator',
    beats: [
      { head: 'Latency vs. Throughput', body: 'Latency is duration (ms); throughput is volume (QPS / MB/s). Think of a highway: speed limit is latency, number of lanes is throughput. Batching boosts throughput but often increases latency.' },
      { head: 'Why Averages Lie', body: '99 requests at 20ms and 1 request at 3,000ms average 50ms—completely masking the slow 1%. Always measure percentiles: p50 (median), p95, and p99.' },
      { head: 'Tail Latency Amplification', body: 'If one page fans out to 20 microservices, each with 99% fast responses (1% slow), the chance the user hits at least one slow call is 1 - 0.99^20 = 18.2%!' }
    ],
    tradeoffs: {
      use: 'Optimize p99 for user-facing interactive paths (checkout, search); optimize throughput for batch pipelines and analytics.',
      avoid: 'Reporting mean latency in SLOs or cranking concurrency past saturation (Little’s Law: queueing explodes latency near 100% utilization).',
      breaks: 'GC pauses, lock contention, cold caches, or noisy neighbors create spikes that amplify across microservice fan-out trees.'
    },
    tools: ['Prometheus Histograms', 'HdrHistogram', 'OpenTelemetry', 'Hedged Requests'],
    deepDive: 'Jeff Dean’s classic paper <em>The Tail at Scale</em> shows how to tame tail latency: use <code>hedged requests</code> (if a read takes longer than p95, fire a duplicate read to another replica and take whichever finishes first), <code>tied requests</code>, and keep server utilization below ~70–80% so queueing delay stays flat.',
    quiz: {
      q: 'A search page makes 15 parallel calls to different backend shards. Each shard has a 1% chance of taking >500ms (p99 = 500ms). Roughly how many page loads will take >500ms?',
      options: [
        '1% — the shards run in parallel so tail latency does not accumulate',
        '~14% — waiting for the slowest of 15 calls amplifies the chance of hitting a slow shard',
        '15% — latency always adds linearly even in parallel'
      ],
      answer: 1,
      explain: 'Probability all 15 are fast is 0.99^15 ≈ 86%, meaning ~14% of users wait on at least one slow tail call. This is Tail Latency Amplification.'
    }
  },
  {
    id: 'availability-nines',
    num: 3,
    module: 'm1',
    level: 'Core',
    readTime: '80s',
    title: 'Availability & The Nines',
    tldr: 'Every extra "9" cuts allowed downtime by 10x—and multiplies cost. Dependencies in series multiply risk; replicas in parallel multiply resilience.',
    hook: 'Product asks for "99.999% uptime" on a new app that calls 4 microservices in sequence, each running at 99.9%. Mathematically, you can barely hit 99.6%.',
    labId: 'lab-availability',
    visualLabel: 'Series vs Parallel Math',
    beats: [
      { head: 'What the Nines Mean', body: '99.9% ("three 9s") allows ~8.76 hours of downtime/year. 99.99% allows 52.6 minutes/year. 99.999% allows just 5.26 minutes/year—requiring automated multi-region failover.' },
      { head: 'Components in Series', body: 'If Request needs A AND B, total availability = P(A) × P(B). Two 99.9% services in sequence drop to 99.8%. Every hard synchronous dependency hurts uptime.' },
      { head: 'Components in Parallel', body: 'If Request succeeds with A OR B, unavailability = (1 - P(A)) × (1 - P(B)). Two independent 99% nodes in parallel reach 99.99% availability!' }
    ],
    tradeoffs: {
      use: 'Redundancy (parallel active nodes) and graceful degradation (fallbacks) on critical revenue paths.',
      avoid: 'Chasing five 9s blindly—going from 99.9% to 99.999% requires multi-region active-active, automated failover, and massive ops complexity.',
      breaks: 'Correlated failures (shared DB, bad config push, DNS outage, single cloud region) defeat parallel math because nodes fail together.'
    },
    tools: ['Multi-AZ Deployments', 'SLI / SLO / Error Budgets', 'Chaos Engineering'],
    deepDive: 'Real reliability is limited by <strong>correlated failures</strong>, not independent hardware crashes. Two replicas in the same availability zone or running the same broken migration do not give you <code>1 - (1 - p)^2</code>. Always isolate failure domains (AZs, regions, cells) and separate data-plane from control-plane deployments.',
    quiz: {
      q: 'Checkout synchronously calls Auth (99.9%), Inventory (99.9%), and Recommendations (99.5%). What is the fastest architectural win to boost checkout availability?',
      options: [
        'Make Recommendations optional/degradable (fallback to cached/popular items) so it is no longer a serial dependency',
        'Upgrade Auth to 99.999% while keeping Recommendations synchronous',
        'Add a load balancer in front of Recommendations'
      ],
      answer: 0,
      explain: 'In series, the weakest link dominates (0.999 × 0.999 × 0.995 = 99.3%). Decoupling non-critical services with graceful fallbacks immediately removes them from the critical failure path.'
    }
  },
  {
    id: 'cap-pacelc',
    num: 4,
    module: 'm1',
    level: 'Core',
    readTime: '95s',
    title: 'CAP & PACELC Theorems',
    tldr: 'Network partitions are unavoidable: choose Consistency (reject stale ops) or Availability (serve possibly stale data). Even without partitions, trade Latency vs Consistency.',
    hook: 'A fiber cut isolates your EU database replica from the US leader. Do you block EU users from updating their cart (CP) or let both regions accept writes and reconcile conflicts later (AP)?',
    labId: 'lab-cap',
    visualLabel: 'Partition Simulator',
    beats: [
      { head: 'CAP During a Partition (P)', body: 'Partitions WILL happen in distributed networks, so "CA" does not exist across nodes. When a link breaks, a system must either reject/stall writes on the minority side (CP) or allow divergent state (AP).' },
      { head: 'PACELC Finishes the Story', body: 'If Partitioned (P), trade Availability (A) vs Consistency (C); Else (E — normal operation!), trade Latency (L) vs Consistency (C). Synchronous cross-region replication adds ~80–150ms latency even when healthy.' },
      { head: 'Per-Operation Choice', body: 'Real systems aren’t purely CP or AP—you choose per workload. Bank balances and seat locks need CP/EC; shopping carts, likes, and DNS caches thrive on AP/EL.' }
    ],
    tradeoffs: {
      use: 'CP/EC (strong consistency) for ledgers, inventory reservations, auth tokens. AP/EL (eventual consistency) for feeds, metrics, caches.',
      avoid: 'Assuming "NoSQL = AP" and "SQL = CP"—modern databases like DynamoDB, Cassandra, and Cosmos DB let you tune consistency per query.',
      breaks: 'AP systems suffer write conflicts and stale reads; CP systems suffer total unavailability on the isolated side of a split.'
    },
    tools: ['Spanner / CockroachDB (CP/EC)', 'Cassandra / DynamoDB (tunable AP/EL)', 'etcd / ZooKeeper (CP)'],
    deepDive: 'Martin Kleppmann notes that CAP’s "C" specifically means <strong>Linearizability</strong> (every read sees the latest completed write as if there were one copy). Many systems choose intermediate models like <code>Read-Your-Writes</code> or <code>Causal Consistency</code> to feel consistent to individual users without paying full global coordination latency.',
    quiz: {
      q: 'Even with zero network failures, why does strongly consistent cross-region replication slow down writes?',
      options: [
        'Because CP databases cannot use indexes across regions',
        'PACELC (E → L vs C): waiting for remote replicas to acknowledge a write adds cross-region network round-trip latency',
        'Because CAP forces databases to pause reads during every write'
      ],
      answer: 1,
      explain: 'That is the "ELC" half of PACELC: even when the network is healthy, stronger consistency requires waiting for synchronous quorum ACKs across the speed of light.'
    }
  },
  {
    id: 'back-of-envelope',
    num: 5,
    module: 'm1',
    level: 'Core',
    readTime: '90s',
    title: 'Back-of-the-Envelope Estimation',
    tldr: 'Turn vague requirements into QPS, bandwidth, and storage orders of magnitude in 60 seconds using powers of 10.',
    hook: 'Before drawing boxes on a whiteboard, you need to know: does this feature need 1 Postgres instance or 20 sharded clusters and a CDN?',
    labId: 'lab-estimation',
    visualLabel: 'Live Capacity Calculator',
    beats: [
      { head: 'Magic Anchors to Memorize', body: '1 day ≈ 86,400s (use 10^5s). 1 million reqs/day ≈ 12 QPS. Peak QPS ≈ 2–3× average. 1 KB = 10^3 B, 1 MB = 10^6 B, 1 GB = 10^9 B, 1 TB = 10^12 B.' },
      { head: 'Latency Numbers Every Dev Should Know', body: 'RAM read ~100ns · NVMe SSD ~0.1ms · Same-AZ network ~0.5ms · Cross-continent RTT ~150ms. One Redis hit is ~100× faster than a complex disk join.' },
      { head: 'Estimate to Drive Decisions', body: 'Don’t calculate numbers for show—use them to decide: "200 GB/yr fits on 1 SSD (no sharding)", "150k read QPS needs Redis + read replicas", "50 Gbps egress demands a CDN".' }
    ],
    tradeoffs: {
      use: 'Order-of-magnitude rounding (10^5 sec/day) to quickly spot bottlenecks in compute, RAM, disk, or network egress.',
      avoid: 'Getting bogged down in exact decimal arithmetic or estimating metrics that don’t change your architecture.',
      breaks: 'Forgetting Peak-to-Average ratio (flash sales can be 10–50× average) or forgetting replication factor (3× storage for 3 replicas).'
    },
    tools: ['Powers of 10', 'Latency Numbers Table', 'Read:Write Ratio'],
    deepDive: 'Always check the <strong>Read:Write ratio</strong>. A 100:1 read-heavy app (Twitter/URL shortener) scales with CDNs, Redis, and read replicas. A 1:1 write-heavy app (IoT telemetry, chat) hits primary disk IOPS and requires LSM-tree storage, partitioning, or write batching.',
    quiz: {
      q: 'An app has 10M Daily Active Users, each making 10 requests/day. What is the rough Average QPS and Peak QPS (assuming 3× peak)?',
      options: [
        '~10 QPS avg, ~30 QPS peak',
        '~1,000 QPS avg, ~3,000 QPS peak',
        '~100,000 QPS avg, ~300,000 QPS peak'
      ],
      answer: 1,
      explain: '10M × 10 = 100M requests/day. Divide by ~10^5 seconds/day = ~1,000 QPS average (1,157 exact), so ~3,000–3,500 QPS at peak.'
    }
  },
  {
    id: 'dns-lifecycle',
    num: 6,
    module: 'm2',
    level: 'Core',
    readTime: '75s',
    title: 'DNS & Request Lifecycle',
    tldr: 'DNS is the internet’s hierarchical, heavily cached phonebook—and your first layer of global traffic steering and failover.',
    hook: 'You swapped your failing primary load balancer IP in DNS, yet 40% of users are still hitting the dead IP 20 minutes later. Your DNS TTL was set to 3600 seconds.',
    visualLabel: 'DNS Resolution & Caching',
    beats: [
      { head: 'Hierarchical Resolution', body: 'Browser Cache → OS Cache → Recursive Resolver (ISP/8.8.8.8) → Root (.) → TLD (.com) → Authoritative Nameserver. Most lookups finish in <5ms from cache.' },
      { head: 'Traffic Steering Superpowers', body: 'GeoDNS returns the closest region’s IP; Weighted DNS splits traffic for blue/green rollouts; Anycast advertises one IP from dozens of global PoPs via BGP.' },
      { head: 'The TTL Trade-off', body: 'Long TTL (1h–24h) cuts DNS lookup latency and nameserver cost, but slows down failover. Short TTL (30–60s) speeds failover, though rogue ISPs sometimes ignore very low TTLs.' }
    ],
    tradeoffs: {
      use: 'GeoDNS + health checks for multi-region routing; Anycast IPs when you need instant BGP-level failover without waiting on DNS TTLs.',
      avoid: 'Relying solely on DNS failover for sub-second recovery—cached records keep sending traffic to dead endpoints.',
      breaks: 'Stale TTL caching during outages, misconfigured CNAME flattening at zone apex, or DNS provider outage taking down your entire domain.'
    },
    tools: ['Cloudflare DNS', 'AWS Route 53', 'Anycast BGP', 'GeoDNS'],
    deepDive: 'A single DNS lookup can add 20–120ms on a cold mobile connection, followed by TCP (1 RTT) + TLS 1.3 (1 RTT) before the first HTTP byte even leaves. HTTP/3 (QUIC) combines transport + TLS handshake to shave precious round trips on high-latency networks.',
    quiz: {
      q: 'Why can’t DNS health-check failover guarantee 100% instant traffic cutover in 5 seconds?',
      options: [
        'DNS only supports IPv4 addresses',
        'Clients, OSes, and ISP resolvers cache DNS records until TTL expires (and some ignore very short TTLs)',
        'Authoritative nameservers only update once per hour'
      ],
      answer: 1,
      explain: 'Because DNS is aggressively cached at multiple layers, clients keep using the cached IP until TTL runs out. Pair DNS with Anycast or global load balancers for fast failover.'
    }
  },
  {
    id: 'cdn-edge',
    num: 7,
    module: 'm2',
    level: 'Core',
    readTime: '75s',
    title: 'CDNs & Edge Caching',
    tldr: 'Serve static assets (and cacheable APIs) from edge PoPs milliseconds from users, absorbing 90%+ of traffic before it ever touches your origin.',
    hook: 'A viral product video embedded on your homepage drove 80 Gbps of egress straight out of your S3 bucket—costing $12,000 in a weekend and throttling your origin.',
    visualLabel: 'Origin Shield & Edge PoPs',
    beats: [
      { head: 'Pull vs. Push CDNs', body: 'Pull CDN (95% of use cases): edge fetches from origin on first cache miss and caches by Cache-Control TTL. Push CDN: you proactively upload large/infrequent files to edge storage.' },
      { head: 'Origin Shielding', body: 'If 200 global PoPs miss cache simultaneously, they hammer your origin. An Origin Shield adds a regional mid-tier cache so only ONE request hits origin.' },
      { head: 'Cache Busting > Purging', body: 'Global cache purges take seconds and can fail. For immutable assets (JS/CSS/images), fingerprint filenames (app.8f3a1.js) with Cache-Control: max-age=31536000, immutable.' }
    ],
    tradeoffs: {
      use: 'All static assets, images, video chunks (HLS/DASH), public read-heavy pages, and DDoS absorption at the edge.',
      avoid: 'Caching personalized or sensitive responses without strict Vary / private headers (risk of leaking User A’s data to User B!).',
      breaks: 'Missing Cache-Control headers, accidental caching of Set-Cookie responses, or low cache-hit ratio from unnormalized query parameters.'
    },
    tools: ['Cloudflare', 'CloudFront', 'Fastly', 'Akamai', 'Cache-Control / ETag'],
    deepDive: 'Watch your <strong>Cache Key</strong>: if marketing adds random <code>?utm_source=...</code> or <code>?fbclid=...</code> params, naive CDNs treat each URL as a separate cache entry, tanking your cache hit ratio from 98% to 5%. Strip non-functional query params at the edge!',
    quiz: {
      q: 'You deployed a new CSS file at /styles.css with Cache-Control: max-age=86400, and users still see broken old styles. What is the cleanest long-term fix?',
      options: [
        'Disable CDN caching for all CSS and JS files',
        'Use content-hashed filenames (e.g., styles.a91c4.css) with long immutable TTLs and short-TTL HTML',
        'Ask users to clear their browser cache'
      ],
      answer: 1,
      explain: 'Content-hashed filenames give you instant cache invalidation on deploy while preserving near-100% cache hit rates with 1-year immutable TTLs.'
    }
  },
  {
    id: 'load-balancers',
    num: 8,
    module: 'm2',
    level: 'Core',
    readTime: '95s',
    title: 'Load Balancers (L4 vs. L7 & Algorithms)',
    tldr: 'Distribute traffic across healthy servers—choose L4 for raw TCP throughput or L7 for smart HTTP routing, TLS termination, and headers.',
    hook: 'Round Robin keeps sending heavy PDF-export requests to Server B, which is already bogged down at 98% CPU, while Servers A and C sit idle at 15%.',
    labId: 'lab-loadbalancer',
    visualLabel: 'Interactive LB Router',
    beats: [
      { head: 'Layer 4 (Transport) vs. Layer 7 (Application)', body: 'L4 routes on IP/Port (TCP/UDP) without inspecting payloads—blazing fast, millions of connections/sec. L7 terminates TLS and inspects HTTP paths, headers, and cookies—enabling /api vs /static routing, canary splits, and WAF.' },
      { head: 'Routing Algorithms', body: 'Round Robin (simple, uniform work), Least Connections / Power-of-Two-Choices (best when request durations vary wildly), Consistent Hashing (maximize local cache affinity).' },
      { head: 'Health Checks & Graceful Draining', body: 'Active probes (/healthz) evict dead nodes automatically; connection draining lets in-flight requests finish before taking a node down for deploys.' }
    ],
    tradeoffs: {
      use: 'L7 (ALB/Envoy/Nginx) for HTTP/gRPC microservices; L4 (NLB/IPVS) in front of L7 fleet or for WebSockets/DB proxies.',
      avoid: 'Sticky sessions unless forced by legacy stateful apps—stickiness creates hot spots and drops state when a server restarts.',
      breaks: 'LB itself becomes a SPOF unless deployed as an active-active pair (or Anycast fleet); shallow health checks return 200 even when DB is unreachable.'
    },
    tools: ['AWS ALB / NLB', 'NGINX', 'HAProxy', 'Envoy', 'Maglev'],
    deepDive: 'At large scale, <strong>Power of Two Random Choices (P2C)</strong> beats global Least Connections: the LB picks 2 random backends and routes to whichever has fewer active requests. It avoids the "herd effect" where multiple load balancers all pile onto the exact same "least loaded" server simultaneously.',
    quiz: {
      q: 'Your API has a mix of 5ms metadata reads and 2-second image resizing requests. Which load balancing strategy best prevents one server from getting buried?',
      options: [
        'Strict Round Robin',
        'Least Connections (or Power of Two Choices)',
        'DNS Round Robin'
      ],
      answer: 1,
      explain: 'When request processing times vary widely, Round Robin piles slow requests onto busy servers. Least Connections (or P2C) naturally steers new traffic to servers with spare capacity.'
    }
  },
  {
    id: 'reverse-proxy-api-gateway',
    num: 9,
    module: 'm2',
    level: 'Core',
    readTime: '75s',
    title: 'Reverse Proxy vs. API Gateway & BFF',
    tldr: 'Reverse proxies shield backends and terminate TLS; API Gateways add auth, rate limiting, and routing; BFFs tailor payloads per client (Web vs Mobile).',
    hook: 'You have 18 microservices, and every team re-implemented JWT verification, CORS, rate limiting, and request logging slightly differently—with three security bugs.',
    visualLabel: 'Edge Gateway & BFF Pattern',
    beats: [
      { head: 'Reverse Proxy', body: 'Sits in front of servers (hiding internal IPs) to handle TLS termination, gzip/brotli compression, caching, and request buffering against slow mobile clients.' },
      { head: 'API Gateway', body: 'A specialized reverse proxy for microservices: centralizes cross-cutting concerns—AuthN/AuthZ, rate limiting, protocol translation (REST→gRPC), telemetry, and path routing.' },
      { head: 'Backend for Frontend (BFF)', body: 'Dedicated thin gateway per client type (iOS BFF, Web BFF) so mobile gets compact aggregated responses in 1 round trip instead of 6 chatty API calls.' }
    ],
    tradeoffs: {
      use: 'An API Gateway to eliminate duplicated auth/throttling boilerplate across microservices; BFF when mobile and desktop payloads diverge sharply.',
      avoid: 'Putting complex business logic inside your API Gateway—it turns into a brittle, hard-to-test distributed monolith.',
      breaks: 'Gateway misconfiguration causes fleet-wide outage; overly tight coupling between gateway deployments and downstream teams slows velocity.'
    },
    tools: ['Kong', 'Envoy', 'AWS API Gateway', 'NGINX', 'Cloudflare Workers'],
    deepDive: 'Keep your gateway <strong>dumb about domain logic, smart about traffic</strong>. If your gateway starts orchestrating complex multi-step business workflows, you have created a centralized bottleneck that every team must coordinate deployments through.',
    quiz: {
      q: 'Which concern does NOT belong inside an API Gateway?',
      options: [
        'JWT signature validation and per-tenant rate limiting',
        'Calculating dynamic shipping discounts and updating inventory rows in SQL',
        'TLS termination and routing /v1/orders to the Orders service'
      ],
      answer: 1,
      explain: 'Gateways should only handle cross-cutting infrastructure concerns (auth, throttling, routing, observability). Business rules and DB writes belong in domain services.'
    }
  },
  {
    id: 'communication-protocols',
    num: 10,
    module: 'm2',
    level: 'Core',
    readTime: '85s',
    title: 'Protocols: REST, gRPC, GraphQL, WebSockets & SSE',
    tldr: 'Pick protocols by direction and contract: REST for public APIs, gRPC for fast internal RPC, GraphQL for flexible client queries, SSE/WebSockets for real-time.',
    hook: 'Your mobile app polls /notifications every 2 seconds across 1M active users—generating 500,000 mostly empty HTTP requests per second.',
    visualLabel: 'Protocol Decision Matrix',
    beats: [
      { head: 'Request–Response (REST, GraphQL, gRPC)', body: 'REST (HTTP+JSON): cacheable, universal, great for public APIs. GraphQL: client picks exact fields to prevent over/under-fetching. gRPC (HTTP/2 + Protobuf): binary, strongly typed, multiplexed, ~5–10× smaller/faster for internal service-to-service calls.' },
      { head: 'Server Push (SSE vs. WebSockets)', body: 'Server-Sent Events (SSE): simple unidirectional server→client stream over plain HTTP (auto-reconnects, works through corporate proxies—ideal for LLM streaming, live tickers, notifications). WebSockets: full-duplex bidirectional TCP frame channel (chat, multiplayer, collab editors).' },
      { head: 'Long Polling Fallback', body: 'Client opens an HTTP request that the server holds open until data arrives or times out, then immediately re-opens. Easy fallback when WebSockets are blocked.' }
    ],
    tradeoffs: {
      use: 'REST externally, gRPC internally, SSE for one-way live feeds/AI streams, WebSockets for bidirectional low-latency apps.',
      avoid: 'WebSockets when you only need server→client updates (SSE is far simpler to scale and debug); GraphQL without query depth/complexity limits.',
      breaks: 'WebSockets are stateful connections—restarts cause thundering-herd reconnect storms; GraphQL N+1 queries can DDoS your own DB without DataLoader.'
    },
    tools: ['HTTP/2 & HTTP/3', 'Protocol Buffers / gRPC', 'GraphQL', 'SSE', 'WebSockets'],
    deepDive: 'A single Linux box with tuned file descriptors can hold <code>500k–1M+ idle WebSocket connections</code> (memory ~2–10 KB per connection), but stateful connections complicate deploys—you must stagger drains with jitter so 500k clients don’t reconnect in the same millisecond.',
    quiz: {
      q: 'You are building a live stock ticker and an AI token streaming response (only the server pushes updates to the browser). Which protocol gives the cleanest trade-off?',
      options: [
        'Short polling every 500ms',
        'Server-Sent Events (SSE) over HTTP',
        'Raw UDP packets from the browser'
      ],
      answer: 1,
      explain: 'SSE runs over standard HTTP, auto-reconnects with Last-Event-ID, passes cleanly through proxies/LBs, and avoids WebSocket upgrade complexity when you only need server→client streaming.'
    }
  }
);

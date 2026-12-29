window.SYS_SHORTS_DIAGRAMS = (() => {
  'use strict';

  // Reusable SVG primitives tuned for light-dark() CSS variables
  const DEFS = `
    <defs>
      <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--text-muted)"/>
      </marker>
      <marker id="arr-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--ok)"/>
      </marker>
      <marker id="arr-acc" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--accent)"/>
      </marker>
      <marker id="arr-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--warn)"/>
      </marker>
    </defs>
  `;

  function box(x, y, w, h, title, sub, tone = 'base') {
    const stroke = tone === 'acc' ? 'var(--accent)' : tone === 'ok' ? 'var(--ok)' : tone === 'warn' ? 'var(--warn)' : tone === 'danger' ? 'var(--danger)' : 'var(--border-strong)';
    const fill = tone === 'acc' ? 'var(--accent-soft)' : tone === 'ok' ? 'var(--ok-soft)' : tone === 'warn' ? 'var(--warn-soft)' : tone === 'danger' ? 'var(--danger-soft)' : 'var(--bg-surface)';
    const titleY = sub ? y + h / 2 - 5 : y + h / 2 + 4;
    return `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1.35"/>
      <text x="${x + w / 2}" y="${titleY}" text-anchor="middle" fill="var(--text-primary)" font-size="12" font-weight="600" font-family="var(--font-sans)">${title}</text>
      ${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 12}" text-anchor="middle" fill="var(--text-secondary)" font-size="10" font-family="var(--font-mono)">${sub}</text>` : ''}
    `;
  }

  function arrow(x1, y1, x2, y2, label = '', tone = 'base', dashed = false) {
    const color = tone === 'ok' ? 'var(--ok)' : tone === 'acc' ? 'var(--accent)' : tone === 'warn' ? 'var(--warn)' : 'var(--text-muted)';
    const mk = tone === 'ok' ? 'url(#arr-ok)' : tone === 'acc' ? 'url(#arr-acc)' : tone === 'warn' ? 'url(#arr-warn)' : 'url(#arr)';
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - 7;
    return `
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="1.4" ${dashed ? 'stroke-dasharray="4 3"' : ''} marker-end="${mk}"/>
      ${label ? `<text x="${mx}" y="${my}" text-anchor="middle" fill="${color}" font-size="9.5" font-weight="600" font-family="var(--font-mono)">${label}</text>` : ''}
    `;
  }

  function wrap(title, caption, inner, h = 195) {
    return `
      <figure class="diagram-figure">
        <svg role="img" viewBox="0 0 680 ${h}" aria-label="${title}">
          <title>${title}</title>
          ${DEFS}
          ${inner}
        </svg>
        <figcaption class="diagram-caption">${caption}</figcaption>
      </figure>
    `;
  }

  return {
    'vertical-vs-horizontal': () => wrap(
      'Vertical vs Horizontal Scaling diagram',
      'Scale up hits a ceiling + SPOF; scale out requires moving state out of app RAM into Redis/DB.',
      `
        <text x="145" y="22" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="700" font-family="var(--font-mono)">VERTICAL (SCALE UP)</text>
        ${box(60, 42, 170, 96, '1 Giant Server', '128 vCPU · 512 GB', 'warn')}
        <text x="145" y="160" text-anchor="middle" fill="var(--danger)" font-size="10.5" font-family="var(--font-mono)">Hardware ceiling + SPOF</text>
        <line x1="268" y1="18" x2="268" y2="175" stroke="var(--border-subtle)" stroke-dasharray="4 4"/>
        <text x="475" y="22" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="700" font-family="var(--font-mono)">HORIZONTAL (SCALE OUT — STATELESS)</text>
        ${box(290, 74, 82, 48, 'Load Bal.', 'L7 Traffic', 'acc')}
        ${box(412, 34, 96, 36, 'App #1', 'Stateless', 'ok')}
        ${box(412, 80, 96, 36, 'App #2', 'Stateless', 'ok')}
        ${box(412, 126, 96, 36, 'App #3', 'Stateless', 'ok')}
        ${box(550, 68, 108, 60, 'Shared State', 'Redis + SQL', 'acc')}
        ${arrow(372, 94, 410, 54, '', 'acc')}
        ${arrow(372, 98, 410, 98, '', 'acc')}
        ${arrow(372, 102, 410, 144, '', 'acc')}
        ${arrow(508, 52, 548, 86, '', 'ok')}
        ${arrow(508, 98, 548, 98, '', 'ok')}
        ${arrow(508, 144, 548, 110, '', 'ok')}
      `
    ),

    'dns-lifecycle': () => wrap(
      'DNS resolution flow diagram',
      'Cached lookups finish in <5ms; TTL controls the speed vs failover lag trade-off.',
      `
        ${box(18, 72, 104, 54, 'Browser / OS', 'Local Cache', 'acc')}
        ${box(164, 72, 124, 54, 'Recursive DNS', 'ISP / 1.1.1.1', 'ok')}
        ${box(340, 22, 130, 44, 'Root (.)', 'Points to .com', 'base')}
        ${box(340, 78, 130, 44, 'TLD (.com)', 'Points to NS', 'base')}
        ${box(340, 134, 130, 44, 'Auth NS', 'IP + TTL=60s', 'warn')}
        ${box(526, 72, 134, 54, 'Closest Edge IP', 'GeoDNS / Anycast', 'ok')}
        ${arrow(122, 99, 162, 99, '1. Query', 'acc')}
        ${arrow(288, 84, 338, 44, '2', 'base', true)}
        ${arrow(288, 99, 338, 99, '3', 'base', true)}
        ${arrow(288, 114, 338, 154, '4', 'warn', true)}
        ${arrow(470, 154, 524, 112, '5. Connect', 'ok')}
      `
    ),

    'cdn-edge': () => wrap(
      'CDN Edge and Origin Shield architecture',
      'Edge PoPs absorb 95% of reads; an Origin Shield collapses global cache misses into 1 origin fetch.',
      `
        ${box(16, 30, 106, 44, 'Users (EU)', '12ms RTT', 'acc')}
        ${box(16, 116, 106, 44, 'Users (Asia)', '15ms RTT', 'acc')}
        ${box(176, 30, 126, 44, 'Edge PoP (FRA)', 'HIT 95%', 'ok')}
        ${box(176, 116, 126, 44, 'Edge PoP (SIN)', 'MISS 5%', 'warn')}
        ${box(360, 72, 128, 54, 'Origin Shield', 'Mid-Tier Cache', 'acc')}
        ${box(544, 72, 118, 54, 'Origin (S3/App)', 'Protected!', 'base')}
        ${arrow(122, 52, 174, 52, 'HIT', 'ok')}
        ${arrow(122, 138, 174, 138, 'MISS', 'warn')}
        ${arrow(302, 134, 358, 108, '1 fetch', 'warn')}
        ${arrow(488, 99, 542, 99, 'Coalesced', 'acc')}
      `
    ),

    'reverse-proxy-api-gateway': () => wrap(
      'API Gateway and BFF architecture',
      'Centralize auth, rate limiting, and TLS at the Gateway/BFF—keep domain business logic inside services.',
      `
        ${box(16, 36, 98, 44, 'Web App', 'Full JSON', 'base')}
        ${box(16, 114, 98, 44, 'iOS / Android', 'Compact', 'base')}
        ${box(168, 32, 162, 130, 'API Gateway / BFF', 'TLS · Auth · Rate Limit', 'acc')}
        ${box(398, 22, 120, 40, 'Orders Svc', 'gRPC', 'ok')}
        ${box(398, 76, 120, 40, 'Catalog Svc', 'gRPC', 'ok')}
        ${box(398, 130, 120, 40, 'Users Svc', 'gRPC', 'ok')}
        ${box(560, 76, 102, 44, 'Telemetry', 'Logs/Traces', 'warn')}
        ${arrow(114, 58, 166, 72, 'HTTPS', 'acc')}
        ${arrow(114, 136, 166, 122, 'HTTPS', 'acc')}
        ${arrow(330, 68, 396, 42, '', 'ok')}
        ${arrow(330, 96, 396, 96, '', 'ok')}
        ${arrow(330, 124, 396, 150, '', 'ok')}
        ${arrow(518, 96, 558, 96, '', 'warn', true)}
      `
    ),

    'communication-protocols': () => wrap(
      'Protocol comparison matrix',
      'Match protocol to direction: REST/GraphQL/gRPC for request-reply, SSE for 1-way push, WebSockets for 2-way.',
      `
        ${box(16, 22, 200, 70, 'REST / GraphQL', 'HTTP+JSON · Public APIs', 'acc')}
        ${box(240, 22, 200, 70, 'gRPC (HTTP/2)', 'Binary Protobuf · Internal', 'ok')}
        ${box(464, 22, 200, 70, 'SSE (Server-Sent)', 'Server → Client · AI/Feeds', 'warn')}
        ${box(128, 112, 200, 66, 'WebSockets', 'Full-Duplex · Chat/Games', 'ok')}
        ${box(352, 112, 200, 66, 'Long Polling', 'HTTP Hold · Legacy Fallback', 'base')}
      `
    ),

    'sql-vs-nosql': () => wrap(
      'SQL vs NoSQL selection map',
      'Default to ACID SQL for structured business records; specialize with KV, Document, Wide-Column, or Graph.',
      `
        ${box(24, 28, 185, 134, 'Relational SQL', 'Postgres · MySQL · ACID', 'acc')}
        ${box(258, 22, 186, 62, 'Key-Value (O(1))', 'Redis · DynamoDB', 'ok')}
        ${box(470, 22, 186, 62, 'Document Store', 'MongoDB · Aggregates', 'warn')}
        ${box(258, 106, 186, 62, 'Wide-Column', 'Cassandra · Write Heavy', 'ok')}
        ${box(470, 106, 186, 62, 'Graph DB', 'Neo4j · Multi-Hop Edges', 'base')}
      `
    ),

    'replication': () => wrap(
      'Leader-Follower replication with read-your-writes',
      'Writes hit Leader; WAL streams to Followers. Route a user’s post-write reads to Leader to avoid stale-read bugs.',
      `
        ${box(18, 70, 102, 52, 'App Server', 'Writes & Reads', 'acc')}
        ${box(186, 26, 140, 54, 'Leader DB', 'All Writes + WAL', 'warn')}
        ${box(406, 26, 128, 50, 'Sync Standby', 'Zero Data Loss', 'ok')}
        ${box(406, 114, 128, 50, 'Async Replica', 'Read Scaling', 'base')}
        ${box(562, 114, 102, 50, 'Lag: 80ms', 'Eventual Read', 'danger')}
        ${arrow(120, 84, 184, 56, 'Write', 'warn')}
        ${arrow(326, 52, 404, 52, 'Sync WAL', 'ok')}
        ${arrow(326, 68, 404, 132, 'Async WAL', 'base', true)}
        ${arrow(120, 108, 404, 140, 'Read Query', 'acc')}
      `
    ),

    'transactions-isolation': () => wrap(
      'MVCC and Isolation levels ladder',
      'Read Committed allows read-modify-write races—use atomic conditional UPDATE, SELECT FOR UPDATE, or version locks.',
      `
        ${box(22, 24, 144, 140, 'Read Committed', 'Default · Lost Update!', 'danger')}
        ${box(190, 24, 144, 140, 'Snapshot / RR', 'MVCC · Write Skew!', 'warn')}
        ${box(358, 24, 144, 140, 'Atomic / Row Lock', 'FOR UPDATE / CAS', 'ok')}
        ${box(526, 24, 134, 140, 'Serializable', 'Strict · Retry Aborts', 'acc')}
        ${arrow(166, 94, 188, 94, '', 'base')}
        ${arrow(334, 94, 356, 94, '', 'base')}
        ${arrow(502, 94, 524, 94, '', 'base')}
      `
    ),

    'denormalization-read-replicas': () => wrap(
      'Normalized writes vs Denormalized read views',
      'Replace expensive 6-table JOINs and COUNT(*) scans with pre-computed counters or materialized views.',
      `
        ${box(20, 26, 176, 138, 'Normalized OLTP', '6 Tables · Slow JOIN', 'warn')}
        ${box(262, 68, 144, 56, 'Async / Trigger', 'Incremental Rollup', 'acc')}
        ${box(470, 26, 188, 138, 'Materialized View', 'O(1) Single Row Read', 'ok')}
        ${arrow(196, 96, 260, 96, 'Events', 'acc')}
        ${arrow(406, 96, 468, 96, 'Pre-compute', 'ok')}
      `
    ),

    'specialized-storage': () => wrap(
      'Polyglot storage routing diagram',
      'Keep primary OLTP lean—route binary blobs to S3, fuzzy search to OpenSearch, and analytics to ClickHouse.',
      `
        ${box(20, 70, 118, 56, 'Application', 'Workload Router', 'acc')}
        ${box(212, 14, 188, 44, 'PostgreSQL (OLTP)', 'ACID Metadata & Orders', 'ok')}
        ${box(212, 74, 188, 44, 'Object Store (S3)', 'Images · PDFs · Video', 'acc')}
        ${box(212, 134, 188, 44, 'Search / OLAP', 'Inverted Index · Columnar', 'warn')}
        ${box(464, 74, 190, 56, 'CDC / Outbox Sync', 'Zero Dual-Write Drift', 'ok')}
        ${arrow(138, 84, 210, 38, 'Tx', 'ok')}
        ${arrow(138, 98, 210, 98, 'Blobs', 'acc')}
        ${arrow(138, 112, 210, 154, 'Query', 'warn')}
        ${arrow(400, 36, 464, 88, 'WAL', 'ok', true)}
        ${arrow(464, 116, 400, 154, 'Sync', 'warn', true)}
      `
    ),

    'caching-layers': () => wrap(
      '5-tier caching hierarchy from browser to database',
      'Every hop closer to the user cuts latency by an order of magnitude (0ms → 15ms → 0.5ms → 10ms).',
      `
        ${box(14, 66, 108, 60, '1. Browser', '0 ms', 'ok')}
        ${box(148, 66, 108, 60, '2. CDN Edge', '10–20 ms', 'ok')}
        ${box(282, 66, 114, 60, '3. L1 In-App', '0.001 ms RAM', 'acc')}
        ${box(422, 66, 114, 60, '4. L2 Redis', '0.5–1 ms', 'acc')}
        ${box(562, 66, 106, 60, '5. DB Pool', '5–25 ms', 'warn')}
        ${arrow(122, 96, 146, 96, '', 'base')}
        ${arrow(256, 96, 280, 96, '', 'base')}
        ${arrow(396, 96, 420, 96, '', 'base')}
        ${arrow(536, 96, 560, 96, '', 'base')}
      `
    ),

    'cache-eviction': () => wrap(
      'LRU vs LFU eviction and TTL jitter',
      'W-TinyLFU/LFU shields hot keys from one-off scan pollution; TTL jitter spreads expirations smoothly.',
      `
        ${box(20, 26, 290, 66, 'LRU (Recency Only)', 'One-time batch scan evicts hot keys!', 'warn')}
        ${box(20, 108, 290, 66, 'LFU / W-TinyLFU (Frequency)', 'Hot keys survive cold scan bursts', 'ok')}
        ${box(356, 26, 304, 148, 'TTL + Random Jitter (±15%)', '60m ± 9m → Flat DB Load', 'acc')}
      `
    ),

    'pubsub-competing': () => wrap(
      'Pub/Sub fan-out with competing consumers',
      'Fan-out copies each event to every service’s own queue; competing workers scale each service independently.',
      `
        ${box(16, 70, 112, 54, 'Order Svc', 'Publishes 1×', 'acc')}
        ${box(176, 70, 108, 54, 'SNS / Topic', 'Fan-Out', 'warn')}
        ${box(336, 24, 118, 46, 'Email Queue', 'Buffered', 'ok')}
        ${box(336, 120, 118, 46, 'Billing Queue', 'Buffered', 'ok')}
        ${box(510, 14, 150, 32, 'Email Worker #1', '', 'base')}
        ${box(510, 52, 150, 32, 'Email Worker #2', '', 'base')}
        ${box(510, 110, 150, 32, 'Billing Worker #1', '', 'base')}
        ${box(510, 148, 150, 32, 'Billing Worker #2', '', 'base')}
        ${arrow(128, 97, 174, 97, '', 'acc')}
        ${arrow(284, 84, 334, 48, 'Copy', 'ok')}
        ${arrow(284, 110, 334, 142, 'Copy', 'ok')}
        ${arrow(454, 40, 508, 30, '', 'base')}
        ${arrow(454, 54, 508, 68, '', 'base')}
        ${arrow(454, 136, 508, 126, '', 'base')}
        ${arrow(454, 150, 508, 164, '', 'base')}
      `
    ),

    'delivery-idempotency': () => wrap(
      'Idempotency key deduplication flow',
      'Store the client-generated Idempotency-Key in the same ACID transaction as the charge—retries safely replay the saved result.',
      `
        ${box(16, 68, 112, 56, 'Mobile Client', 'Key: req_9a8f', 'acc')}
        ${box(196, 68, 140, 56, 'Payment API', 'Checks Key Lock', 'warn')}
        ${box(402, 26, 256, 58, '1st Attempt: Key New', 'ACID Tx: Charge + Save Key → 200', 'ok')}
        ${box(402, 112, 256, 58, 'Retry: Key Exists!', 'Skip Charge → Return Saved 200', 'acc')}
        ${arrow(128, 86, 194, 86, 'POST', 'acc')}
        ${arrow(128, 108, 194, 108, 'Retry', 'warn', true)}
        ${arrow(336, 84, 400, 56, 'New', 'ok')}
        ${arrow(336, 108, 400, 140, 'Dup', 'acc')}
      `
    ),

    'backpressure-load-leveling': () => wrap(
      'Queue-based load leveling and backpressure',
      'Durable queues absorb bursts for async work; bounded buffers + 503 load shedding protect synchronous APIs from OOM.',
      `
        ${box(16, 68, 122, 56, '50k QPS Spike', 'Flash Sale Burst', 'danger')}
        ${box(192, 28, 158, 54, 'Durable Queue', 'Levels Spike → 2k/s', 'ok')}
        ${box(192, 112, 158, 54, 'Load Shedder', 'Fast 429/503 Low-Pri', 'warn')}
        ${box(418, 68, 126, 56, 'Steady Workers', 'Safe 2k QPS Rate', 'acc')}
        ${box(576, 68, 88, 56, 'SQL DB', '60% CPU', 'ok')}
        ${arrow(138, 84, 190, 56, 'Async', 'ok')}
        ${arrow(138, 108, 190, 138, 'Sync', 'warn')}
        ${arrow(350, 56, 416, 86, 'Pull', 'ok')}
        ${arrow(544, 96, 574, 96, '', 'ok')}
      `
    ),

    'outbox-cdc': () => wrap(
      'Transactional Outbox with Debezium CDC',
      'Commit entity + outbox event in ONE local ACID transaction; Debezium tails the WAL to publish to Kafka reliably.',
      `
        ${box(16, 68, 114, 56, 'Order Service', '1 Local Tx', 'acc')}
        ${box(180, 26, 166, 140, 'PostgreSQL ACID', 'orders + outbox table', 'ok')}
        ${box(406, 68, 120, 56, 'Debezium CDC', 'Tails WAL Log', 'warn')}
        ${box(568, 68, 96, 56, 'Kafka', 'At-Least-Once', 'acc')}
        ${arrow(130, 96, 178, 96, 'BEGIN..COMMIT', 'ok')}
        ${arrow(346, 96, 404, 96, 'WAL', 'warn')}
        ${arrow(526, 96, 566, 96, 'Publish', 'acc')}
      `
    ),

    'distributed-locking': () => wrap(
      'Distributed lease with fencing token',
      'A monotonic fencing token verified by storage guarantees a paused, expired lock holder can never overwrite newer work.',
      `
        ${box(16, 22, 138, 54, 'Worker A (Paused)', 'Token #33 (Expired)', 'danger')}
        ${box(16, 116, 138, 54, 'Worker B (Active)', 'Token #34 (Valid)', 'ok')}
        ${box(224, 68, 152, 56, 'Consensus Lock', 'etcd / ZK Counter', 'acc')}
        ${box(454, 56, 206, 80, 'Storage Server', 'Highest Token Seen: 34', 'ok')}
        ${arrow(154, 142, 452, 114, 'Write(#34) → OK', 'ok')}
        ${arrow(154, 48, 452, 78, 'Late Write(#33) → REJECT!', 'danger', true)}
      `
    ),

    'distributed-transactions-saga': () => wrap(
      'Saga orchestration with compensating actions',
      'Avoid cross-service DB locks (2PC): run local transactions and trigger semantic compensating actions if a step fails.',
      `
        ${box(18, 28, 128, 52, 'T1: Flight', 'Reserved ✓', 'ok')}
        ${box(198, 28, 128, 52, 'T2: Hotel', 'Reserved ✓', 'ok')}
        ${box(378, 28, 132, 52, 'T3: Payment', 'DECLINED ✗', 'danger')}
        ${box(198, 118, 128, 52, 'C2: Undo Hotel', 'Cancelled ↺', 'warn')}
        ${box(18, 118, 128, 52, 'C1: Undo Flight', 'Cancelled ↺', 'warn')}
        ${box(544, 68, 120, 58, 'Orchestrator', 'Temporal / State', 'acc')}
        ${arrow(146, 54, 196, 54, 'Next', 'ok')}
        ${arrow(326, 54, 376, 54, 'Next', 'ok')}
        ${arrow(444, 80, 326, 144, 'Compensate', 'warn', true)}
        ${arrow(198, 144, 148, 144, 'Undo', 'warn', true)}
      `
    ),

    'probabilistic-structures': () => wrap(
      'Bloom Filter bit array lookup',
      'If ANY hashed bit is 0 → definitely absent (skip DB!). All 1s → probably present (~1% false positive, check DB).',
      `
        ${box(18, 66, 118, 56, 'Query Key', 'h1, h2, h3', 'acc')}
        ${box(188, 56, 224, 76, 'Bit Array (10 bits/item)', '[1][0][1][1][0][1][0][1]', 'warn')}
        ${box(478, 22, 184, 58, 'Any Bit == 0', '100% NOT IN DB (Skip!)', 'ok')}
        ${box(478, 112, 184, 58, 'All Bits == 1', 'Maybe Present → Check DB', 'acc')}
        ${arrow(136, 94, 186, 94, 'Hash', 'acc')}
        ${arrow(412, 78, 476, 50, '0 found', 'ok')}
        ${arrow(412, 110, 476, 140, 'All 1s', 'acc')}
      `
    ),

    'monolith-vs-microservices': () => wrap(
      'Modular Monolith vs Microservices with Database-per-Service',
      'Start with a Modular Monolith; if you split services, each service MUST own its own database.',
      `
        ${box(24, 24, 212, 142, 'Modular Monolith', '1 Binary · 0 Net Hops · ACID', 'ok')}
        <text x="276" y="100" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="700" font-family="var(--font-mono)">Strangler →</text>
        ${box(322, 22, 144, 44, 'Orders Service', 'Own Orders DB', 'acc')}
        ${box(322, 78, 144, 44, 'Payments Svc', 'Own Ledger DB', 'acc')}
        ${box(322, 134, 144, 44, 'Shipping Svc', 'Own Ship DB', 'acc')}
        ${box(518, 64, 142, 66, 'Service Mesh', 'Discovery + mTLS', 'warn')}
        ${arrow(466, 44, 516, 84, '', 'acc')}
        ${arrow(466, 100, 516, 98, '', 'acc')}
        ${arrow(466, 156, 516, 112, '', 'acc')}
      `
    ),

    'ha-failover-multiregion': () => wrap(
      'Active-Passive vs Active-Active multi-region architecture',
      'Active-Passive avoids write conflicts (minutes RTO); Active-Active / Cells cut global latency at higher complexity.',
      `
        ${box(24, 24, 290, 68, 'Active–Passive (Warm Standby)', 'US Primary → Async EU Standby', 'acc')}
        ${box(24, 108, 290, 68, 'Active–Active / Geo-Pinned Cells', 'EU Users → EU · US Users → US', 'ok')}
        ${box(366, 24, 290, 152, 'Define Before Building', 'RTO (Downtime) · RPO (Data Loss)', 'warn')}
      `
    ),

    'cqrs-event-sourcing': () => wrap(
      'CQRS and Event Sourcing architecture',
      'Commands append immutable events; async projectors build fast specialized read views (Elasticsearch/Redis).',
      `
        ${box(16, 26, 118, 52, 'Command', 'Write / Mutate', 'warn')}
        ${box(188, 26, 152, 52, 'Event Store / DB', 'Append Immutable', 'acc')}
        ${box(400, 26, 114, 52, 'Projector', 'Async Worker', 'ok')}
        ${box(556, 26, 108, 52, 'Read View', 'ES / Redis', 'ok')}
        ${box(16, 118, 118, 52, 'Query', 'Fast Read', 'ok')}
        ${arrow(134, 52, 186, 52, '', 'warn')}
        ${arrow(340, 52, 398, 52, 'Stream', 'acc')}
        ${arrow(514, 52, 554, 52, 'Update', 'ok')}
        ${arrow(134, 144, 610, 80, 'Eventual Read', 'ok', true)}
      `
    ),

    'observability': () => wrap(
      'Three Pillars of Observability',
      'Metrics alert on symptoms (RED/USE), Traces pinpoint the slow hop, and Structured Logs explain the root cause.',
      `
        ${box(20, 24, 194, 72, '1. Metrics (RED/USE)', 'QPS · Error% · p99 Alerts', 'acc')}
        ${box(242, 24, 194, 72, '2. Distributed Traces', 'Span Waterfall + trace_id', 'ok')}
        ${box(464, 24, 194, 72, '3. Structured Logs', 'JSON Context + Error Stack', 'warn')}
        ${box(120, 120, 440, 52, 'OpenTelemetry Collector', 'Tail Sampling: 100% Errors + 1% Healthy', 'acc')}
      `
    ),

    'case-url-shortener': () => wrap(
      'URL Shortener architecture',
      '100:1 read-heavy: serve 302 redirects from Redis (<5ms), generate Base62 IDs via range allocator, log clicks async via Kafka.',
      `
        ${box(16, 68, 92, 56, 'Client', 'GET /a7X9k', 'acc')}
        ${box(146, 68, 118, 56, 'Redirect API', 'Stateless', 'ok')}
        ${box(316, 22, 148, 54, 'Redis Cache', '99% Hot Hits (<2ms)', 'ok')}
        ${box(316, 114, 148, 54, 'KV / SQL DB', 'Base62 → LongURL', 'base')}
        ${box(522, 68, 142, 56, 'Kafka Analytics', 'Async Click Counts', 'warn')}
        ${arrow(108, 96, 144, 96, '', 'acc')}
        ${arrow(264, 82, 314, 50, '1. Lookup', 'ok')}
        ${arrow(264, 110, 314, 140, '2. Miss', 'base', true)}
        ${arrow(264, 96, 520, 96, '302 + Emit', 'warn', true)}
      `
    ),

    'case-rate-limiter': () => wrap(
      'Distributed Rate Limiter architecture',
      'Gateways execute atomic Redis Lua scripts (<0.5ms) and cache hot-blocked IPs locally in RAM.',
      `
        ${box(16, 68, 98, 56, 'Clients', '500k QPS', 'acc')}
        ${box(168, 58, 152, 76, 'API Gateway Fleet', 'L1 Deny + Rules Cache', 'warn')}
        ${box(386, 24, 146, 56, 'Redis + Lua', 'Atomic Check+Incr', 'ok')}
        ${box(386, 116, 146, 56, 'Backend APIs', 'Protected!', 'acc')}
        ${box(568, 116, 96, 56, 'HTTP 429', 'Retry-After', 'danger')}
        ${arrow(114, 96, 166, 96, '', 'acc')}
        ${arrow(320, 78, 384, 52, '<0.5ms', 'ok')}
        ${arrow(320, 114, 384, 144, 'Allow', 'acc')}
      `
    ),

    'case-realtime-chat': () => wrap(
      'Real-time chat architecture',
      'Stateful WebSocket gateways route via Redis session registry; messages persist in Cassandra keyed by channel + Snowflake ID.',
      `
        ${box(14, 24, 96, 46, 'User A', 'WS Socket', 'acc')}
        ${box(14, 120, 96, 46, 'User B', 'WS Socket', 'acc')}
        ${box(156, 24, 126, 46, 'Chat GW #4', 'Stateful', 'ok')}
        ${box(156, 120, 126, 46, 'Chat GW #19', 'Stateful', 'ok')}
        ${box(348, 24, 146, 52, 'Redis Pub/Sub', 'user → GW Map', 'warn')}
        ${box(348, 116, 146, 52, 'Cassandra/Scylla', 'channel + Snowflake', 'acc')}
        ${box(544, 68, 120, 56, 'APNs / FCM', 'If B Offline', 'base')}
        ${arrow(110, 47, 154, 47, '', 'acc')}
        ${arrow(282, 47, 346, 47, 'Route', 'warn')}
        ${arrow(348, 66, 282, 134, 'Deliver', 'ok')}
        ${arrow(156, 143, 112, 143, 'Push', 'ok')}
        ${arrow(282, 62, 346, 132, 'Persist', 'acc')}
        ${arrow(494, 50, 542, 86, 'Offline', 'base', true)}
      `
    ),

    'case-payment-system': () => wrap(
      'Double-entry payment system architecture',
      'Idempotency key + ACID Double-Entry Ledger + Async PSP Webhooks + Daily Reconciliation guarantee zero money drift.',
      `
        ${box(14, 68, 108, 56, 'Checkout', 'Idem-Key UUID', 'acc')}
        ${box(164, 68, 134, 56, 'Payment Svc', 'State Machine', 'warn')}
        ${box(348, 22, 156, 56, 'Double-Entry DB', 'Debit −$50 · Credit +$50', 'ok')}
        ${box(348, 114, 156, 56, 'PSP (Stripe/Adyen)', 'Signed Webhooks', 'acc')}
        ${box(546, 68, 120, 56, 'Reconciler', 'Nightly Audit', 'ok')}
        ${arrow(122, 96, 162, 96, '', 'acc')}
        ${arrow(298, 82, 346, 50, 'ACID', 'ok')}
        ${arrow(298, 110, 346, 142, 'Charge', 'warn')}
        ${arrow(504, 50, 544, 86, '', 'ok', true)}
        ${arrow(504, 142, 544, 106, '', 'acc', true)}
      `
    ),

    'case-media-streaming': () => wrap(
      'Media upload and adaptive HLS video streaming architecture',
      'Clients upload straight to S3 via Pre-Signed URL; parallel workers transcode HLS bitrates served globally from CDN.',
      `
        ${box(14, 24, 104, 48, 'Creator App', 'Multipart', 'acc')}
        ${box(14, 118, 104, 48, 'API Server', 'Signs Ticket', 'base')}
        ${box(174, 24, 132, 56, 'Raw S3 Bucket', 'Direct Upload', 'ok')}
        ${box(356, 24, 138, 56, 'FFmpeg Workers', '1080p·720p·360p', 'warn')}
        ${box(542, 24, 124, 56, 'CDN Edge', 'HLS .m3u8', 'ok')}
        ${box(542, 118, 124, 48, 'Viewers', 'Adaptive Play', 'acc')}
        ${arrow(66, 72, 66, 116, '1. Ticket', 'base')}
        ${arrow(118, 48, 172, 48, '2. PUT', 'ok')}
        ${arrow(306, 52, 354, 52, '3. Event', 'warn')}
        ${arrow(494, 52, 540, 52, '4. Chunks', 'ok')}
        ${arrow(604, 80, 604, 116, '5. Stream', 'acc')}
      `
    ),

    _default: (short) => wrap(
      `${short.title} mental model`,
      short.tldr,
      `${box(140, 55, 400, 80, short.title, short.visualLabel || 'System Design', 'acc')}`
    )
  };
})();

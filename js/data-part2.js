window.SYS_SHORTS_DATA = window.SYS_SHORTS_DATA || [];

window.SYS_SHORTS_DATA.push(
  {
    id: 'sql-vs-nosql',
    num: 11,
    module: 'm3',
    level: 'Core',
    readTime: '85s',
    title: 'SQL vs. NoSQL: Choosing the Right Store',
    tldr: 'Default to Relational SQL (PostgreSQL) for structured data and transactions; pick a specialized NoSQL model when access patterns or scale demand it.',
    hook: 'A team chose a document DB for an e-commerce checkout "to move fast", and 6 months later they are manually implementing multi-document joins and ledger rollback logic in application code.',
    visualLabel: 'Database Model Map',
    beats: [
      { head: 'Relational (SQL / RDBMS)', body: 'Normalized tables, strict schemas, flexible ad-hoc joins, and strong ACID transactions. Modern Postgres handles JSONB, full-text search, geospatial, and 10k+ QPS on one node.' },
      { head: 'The 4 NoSQL Families', body: 'Key-Value (Redis/DynamoDB: ultra-fast O(1) lookup by key), Document (MongoDB: nested self-contained aggregates), Wide-Column (Cassandra/ScyllaDB: massive time-series/write throughput), Graph (Neo4j: multi-hop social/fraud traversals).' },
      { head: 'Access Pattern First', body: 'SQL lets you design data first and query many ways later. Most NoSQL stores require designing tables around your exact queries upfront (denormalized per query).' }
    ],
    tradeoffs: {
      use: 'SQL as your default system of record; NoSQL for extreme write ingestion (Cassandra), single-digit ms KV access (DynamoDB/Redis), or deep graph hops.',
      avoid: 'Picking NoSQL just to skip migrations—schema doesn’t disappear, it just moves implicitly into your app code ("schema-on-read").',
      breaks: 'SQL struggles with unbounded multi-TB single-node write throughput; NoSQL breaks down when product asks for unpredictable cross-entity joins and aggregations.'
    },
    tools: ['PostgreSQL', 'MySQL', 'DynamoDB', 'MongoDB', 'Cassandra / ScyllaDB', 'Neo4j'],
    deepDive: 'The old myth "SQL cannot scale horizontally" is obsolete: <strong>NewSQL</strong> systems (Google Spanner, CockroachDB, TiDB, Vitess) combine SQL + ACID transactions with distributed Raft-replicated shards—trading slightly higher write latency for horizontal scale.',
    quiz: {
      q: 'You are designing a ride-sharing payment ledger where every transfer must atomically debit Rider, credit Driver, and record platform fee with zero drift. Best default choice?',
      options: [
        'Relational SQL database with ACID transactions (e.g., PostgreSQL)',
        'Wide-column eventually consistent store (e.g., Cassandra)',
        'In-memory Key-Value cache (e.g., Memcached)'
      ],
      answer: 0,
      explain: 'Financial ledgers require strict atomicity, consistency, and multi-row invariants—the sweet spot of relational ACID databases.'
    }
  },
  {
    id: 'btree-vs-lsm',
    num: 12,
    module: 'm3',
    level: 'Intermediate',
    readTime: '95s',
    title: 'Storage Internals: B-Trees vs. LSM-Trees & WAL',
    tldr: 'B-Trees update fixed pages in place for predictable fast reads; LSM-Trees append sequentially for blazing write throughput at the cost of background compaction.',
    hook: 'Your IoT service ingests 200,000 sensor readings/sec into a B-Tree table with 5 secondary indexes, and disk random IOPS completely saturates at 25% CPU.',
    labId: 'lab-storage-engine',
    visualLabel: 'B-Tree vs LSM-Tree Lab',
    beats: [
      { head: 'Write-Ahead Log (WAL)', body: 'Almost EVERY durable database appends mutations to an append-only WAL on disk BEFORE modifying in-memory/on-disk structures, guaranteeing crash recovery without random seeks.' },
      { head: 'B-Trees (Postgres, MySQL InnoDB)', body: 'Balanced tree of 4–16 KB pages updated in place. Point & range reads are fast and predictable (3–4 page hops for billions of rows), but random writes cause page splits and random disk I/O.' },
      { head: 'LSM-Trees (RocksDB, Cassandra, Scylla)', body: 'Writes go into an in-memory sorted MemTable (+ WAL) and flush sequentially to immutable SSTable files on disk. Blazing writes! Reads check MemTable + Bloom Filters + SSTable levels; background compaction merges files.' }
    ],
    tradeoffs: {
      use: 'B-Trees for read-heavy OLTP and predictable low-tail-latency queries; LSM-Trees for write-heavy ingestion, logs, metrics, and time-series.',
      avoid: 'LSM-Trees without Bloom Filters (missing-key reads would scan every SSTable) or ignoring compaction I/O spikes.',
      breaks: 'LSM compaction storms can suddenly spike p99 read latency; B-Tree secondary indexes on random UUIDv4 keys cause severe page fragmentation (use UUIDv7/ULID!).'
    },
    tools: ['InnoDB / Postgres B-Tree', 'RocksDB', 'Cassandra / Bigtable', 'UUIDv7'],
    deepDive: 'Pro tip from storage internals: using random <strong>UUIDv4</strong> as a clustered primary key in InnoDB/B-Tree forces every insert into a random leaf page, causing cache misses and 50% full fragmented pages. Switching to time-ordered <strong>UUIDv7</strong> or <strong>ULID</strong> turns random B-Tree inserts into sequential right-edge appends—often 3–5× faster!',
    quiz: {
      q: 'Why does an LSM-Tree database like Cassandra/RocksDB sustain much higher write throughput than a traditional B-Tree?',
      options: [
        'It skips writing to disk entirely and relies only on RAM',
        'It converts random writes into fast sequential appends (WAL + MemTable flush to immutable SSTables)',
        'It does not support primary keys'
      ],
      answer: 1,
      explain: 'Sequential disk appends + in-memory MemTable writes avoid random in-place page updates, shifting sorting/merging work to asynchronous background compaction.'
    }
  },
  {
    id: 'replication',
    num: 13,
    module: 'm3',
    level: 'Core',
    readTime: '85s',
    title: 'Database Replication & Lag',
    tldr: 'Copy data across nodes for fault tolerance and read scaling—but asynchronous replication creates subtle "stale read" bugs unless you handle lag.',
    hook: 'A user edits their profile bio, clicks Save, gets redirected to their profile page, and sees their OLD bio. They panic and think the save failed.',
    visualLabel: 'Leader-Follower Replication',
    beats: [
      { head: 'Leader–Follower (Primary–Replica)', body: 'All writes hit the Leader, which ships WAL/binlog changes to Followers. Followers serve read queries and stand ready for failover. Great for read-heavy systems.' },
      { head: 'Sync vs. Async Replication', body: 'Synchronous: Leader waits for a follower ACK before returning OK (zero data loss, higher write latency, stalls if follower dies). Async: fast writes, but crashes can lose recent unreplicated writes and reads see stale data.' },
      { head: 'Multi-Leader & Leaderless', body: 'Multi-leader (multi-region writes) reduces write latency globally but forces conflict resolution (LWW, CRDTs). Leaderless (Dynamo/Cassandra) uses quorums: W + R > N guarantees overlap.' }
    ],
    tradeoffs: {
      use: 'Semi-synchronous (1 sync standby + async read replicas) for strong durability with high read throughput.',
      avoid: 'Multi-leader replication unless you truly need low-latency local writes across continents—conflict resolution is notoriously bug-prone.',
      breaks: 'Replication lag causes read-after-write anomalies; promoting an async replica during a leader crash can silently drop committed writes (and cause split-brain if old leader revives).'
    },
    tools: ['Postgres Streaming Replication', 'Aurora Read Replicas', 'Dynamo Quorum (W+R>N)'],
    deepDive: 'How to fix the "I edited my profile and saw the old one" bug (<strong>Read-Your-Writes consistency</strong>): route reads for the user’s own recently modified data to the Leader for 5–10 seconds, or pass the write’s <code>LSN / timestamp</code> in a cookie and wait until the replica catches up to that offset.',
    quiz: {
      q: 'A user posts a comment (written to Leader) and immediately reloads the page (served by an async Read Replica), and their comment is missing. What is the cleanest fix?',
      options: [
        'Route the user’s own reads to the Leader for a short window after a write (or track replication LSN)',
        'Turn off all read replicas permanently',
        'Switch to multi-leader replication across 5 regions'
      ],
      answer: 0,
      explain: 'Routing a user’s own post-write reads to the leader (or pinning to a replica caught up to their write LSN) guarantees Read-Your-Writes consistency without sacrificing read scaling for everyone else.'
    }
  },
  {
    id: 'sharding-consistent-hashing',
    num: 14,
    module: 'm3',
    level: 'Intermediate',
    readTime: '95s',
    title: 'Sharding & Consistent Hashing',
    tldr: 'Split data horizontally across independent databases when one primary hits write or storage limits—use Consistent Hashing to minimize data movement on resize.',
    hook: 'You sharded users with hash(user_id) % 4. Traffic grew, so you added a 5th shard (% 5)—and suddenly 80% of keys mapped to the wrong shard, causing a total cache miss storm and massive data migration.',
    labId: 'lab-consistent-hash',
    visualLabel: 'Consistent Hash Ring Lab',
    beats: [
      { head: 'Picking the Shard Key', body: 'Your shard key determines data locality and load balance. Range sharding (by date) supports range scans but creates hot shards on "today". Hash sharding spreads load evenly but breaks range queries.' },
      { head: 'Consistent Hashing + Virtual Nodes', body: 'Place both servers and keys on a 0–360° hash ring; each key belongs to the next server clockwise. Adding/removing 1 of N servers moves only ~1/N of keys! Virtual nodes (vnodes) prevent uneven arcs.' },
      { head: 'The Real Cost of Sharding', body: 'Cross-shard JOINs become slow scatter-gather queries, cross-shard ACID transactions require 2PC, and celebrity/tenant hot keys still overload a single shard.' }
    ],
    tradeoffs: {
      use: 'Sharding only when vertical scaling + caching + read replicas + partitioning are exhausted; Consistent Hashing for distributed caches (Redis/Memcached) and KV stores.',
      avoid: 'Sharding prematurely—it permanently multiplies operational and query complexity.',
      breaks: 'Hot-key / celebrity skew (e.g., Justin Bieber’s shard melts down); resharding without dual-writes causes downtime or data loss.'
    },
    tools: ['Vitess', 'Citus', 'DynamoDB Partitions', 'Redis Cluster (16384 hash slots)'],
    deepDive: 'Note that <strong>Redis Cluster</strong> and <strong>Vitess</strong> use an even simpler variant of consistent hashing: fixed logical <code>hash slots</code> (e.g., 16,384 buckets) mapped to physical nodes. Rebalancing just moves a subset of logical slots from one node to another—zero ring math needed at lookup time.',
    quiz: {
      q: 'With standard modulo hashing (hash(key) % N), what happens when you scale from N=4 to N=5 cache nodes?',
      options: [
        'Only 20% of cached keys move to the new node',
        'Roughly 80% of keys remap to different nodes, causing a massive cache miss storm',
        'Zero keys move until TTL expires'
      ],
      answer: 1,
      explain: 'Changing the modulus N alters the remainder for almost every key (~(N-1)/N remapped). Consistent hashing with virtual nodes restricts movement to ~1/N.'
    }
  },
  {
    id: 'transactions-isolation',
    num: 15,
    module: 'm3',
    level: 'Intermediate',
    readTime: '90s',
    title: 'Transactions, ACID & Isolation Levels',
    tldr: 'Not all "ACID transactions" prevent race conditions—default Read Committed still allows lost updates and double-spends without explicit locking or higher isolation.',
    hook: 'Two concurrent API requests both read balance = $100, both check balance >= $80, and both subtract $80—leaving the account at -$60 despite using SQL transactions.',
    visualLabel: 'Isolation Levels & MVCC',
    beats: [
      { head: 'MVCC (Multi-Version Concurrency Control)', body: 'Readers don’t block writers and writers don’t block readers: the DB keeps row snapshots stamped by transaction ID so concurrent queries see a consistent point in time.' },
      { head: 'The Isolation Ladder', body: 'Read Committed (Postgres default): prevents dirty reads, still vulnerable to Lost Updates & Read Skew. Repeatable Read / Snapshot Isolation: fixes read skew, still vulnerable to Write Skew. Serializable: acts as if transactions ran one-by-one.' },
      { head: 'Preventing Double-Spends in Practice', body: 'Use atomic conditional updates (UPDATE accounts SET bal = bal - 80 WHERE id = 1 AND bal >= 80), SELECT ... FOR UPDATE (pessimistic lock), or Optimistic Concurrency Control (WHERE version = old_version).' }
    ],
    tradeoffs: {
      use: 'Atomic SQL updates or SELECT FOR UPDATE / Optimistic Locking (version column) for high-contention balances and seat reservations.',
      avoid: 'Blindly running Serializable on high-contention tables without retry loops—serialization failures abort transactions under load.',
      breaks: 'Read-modify-write races in app code under Read Committed; deadlocks when two transactions lock rows in opposite order (always lock IDs in sorted order!).'
    },
    tools: ['PostgreSQL MVCC', 'SELECT FOR UPDATE', 'Optimistic Locking (version)', 'SSI'],
    deepDive: '<strong>Write Skew</strong> is the classic Snapshot Isolation trap: two on-call doctors both check <code>COUNT(on_call) >= 2</code> in concurrent snapshots and both click "leave shift", leaving 0 doctors on call! Fix it with <code>SELECT FOR UPDATE</code> on a shared parent/lock row, or <code>SERIALIZABLE</code> isolation.',
    quiz: {
      q: 'Two users try to book the last concert seat at the exact same millisecond under Postgres default isolation (Read Committed). Which SQL pattern safely prevents double-booking?',
      options: [
        'Run SELECT status, check in app code, then run UPDATE status = "booked"',
        'UPDATE seats SET status = "booked", user_id = $1 WHERE id = $2 AND status = "available" (check affected rows === 1)',
        'Wrap the SELECT and UPDATE in a Read Committed BEGIN/COMMIT block'
      ],
      answer: 1,
      explain: 'An atomic conditional UPDATE acquires a row lock and validates status = "available" atomically—the second concurrent transaction sees 0 rows updated. Plain Read Committed still permits read-modify-write races.'
    }
  },
  {
    id: 'denormalization-read-replicas',
    num: 16,
    module: 'm3',
    level: 'Core',
    readTime: '75s',
    title: 'Denormalization & Materialized Views',
    tldr: 'Normalize to keep writes clean; strategically denormalize (or maintain materialized views) when expensive multi-table joins bottleneck reads.',
    hook: 'Rendering an order history page joins 6 tables and runs COUNT(*) across 40M rows on every request—taking 1.8 seconds even with indexes.',
    visualLabel: 'Normalized vs Denormalized',
    beats: [
      { head: 'Normalization vs. Denormalization', body: 'Normalized data stores each fact once (zero update anomalies, slower multi-join reads). Denormalization duplicates or pre-computes data (like like_count or author_name) so reads are a single O(1) lookup.' },
      { head: 'Materialized Views & Rollup Tables', body: 'Pre-compute expensive aggregates (daily revenue, leaderboard ranks) into physical tables refreshed on schedule or incrementally via event streams.' },
      { head: 'Covering Indexes First', body: 'Before duplicating data across tables, check if a composite/covering index (e.g., INCLUDE columns) satisfies the query from the index alone—zero table heap lookups!' }
    ],
    tradeoffs: {
      use: 'Pre-computed counters, read-heavy dashboards, and immutable snapshots (e.g., storing shipping_address & unit_price directly on historical order rows).',
      avoid: 'Denormalizing frequently mutated fields (like a user’s display name across 10M comments) unless async fan-out updates are acceptable.',
      breaks: 'Write amplification and silent data drift when one code path updates the primary table but forgets to update the denormalized copy.'
    },
    tools: ['Postgres Materialized Views', 'ClickHouse', 'Covering Indexes', 'CDC Pipelines'],
    deepDive: 'Notice that storing <code>unit_price</code> on an <code>order_items</code> row isn’t "bad denormalization"—it’s domain accuracy (historical invoices shouldn’t change when today’s product price changes). Always distinguish <em>historical snapshots</em> from <em>cached copies</em>.',
    quiz: {
      q: 'Your homepage runs SELECT COUNT(*) FROM likes WHERE post_id = ? across 50M rows on every view. What is the most effective fix?',
      options: [
        'Store a pre-computed like_count column on the posts table (updated atomically or asynchronously via queue)',
        'Add more web servers behind the load balancer',
        'Split the likes table into 20 normalized sub-tables'
      ],
      answer: 0,
      explain: 'Denormalizing the aggregate count turns an O(N) index scan into an O(1) column read. For ultra-hot posts, buffer increments in Redis and flush periodically to SQL.'
    }
  },
  {
    id: 'specialized-storage',
    num: 17,
    module: 'm3',
    level: 'Core',
    readTime: '80s',
    title: 'Specialized Stores: Object, Search & Time-Series',
    tldr: 'Never stuff blobs, full-text search, or billions of metrics into your primary OLTP SQL database—route each workload to purpose-built storage.',
    hook: 'Someone stored 5 MB user PDFs as BYTEA columns in PostgreSQL. Backups now take 9 hours, replication lags by minutes, and storage costs 10× more than S3.',
    visualLabel: 'Polyglot Storage Routing',
    beats: [
      { head: 'Object / Blob Storage (S3, GCS)', body: 'Store images, videos, PDFs, backups, and Parquet files in Object Storage (99.999999999% durability, ~$0.02/GB/mo) and keep only the URL/metadata in your database.' },
      { head: 'Search Engines (Elasticsearch / OpenSearch)', body: 'Built on Inverted Indexes (word → list of doc IDs) for fuzzy matching, typo tolerance, stemming, faceted filters, and BM25 relevance ranking—things SQL LIKE "%foo%" cannot scale.' },
      { head: 'Time-Series & Columnar OLAP (ClickHouse, Timescale)', body: 'Store data by column instead of row with delta/run-length compression—scanning 1 billion analytics rows in milliseconds instead of minutes.' }
    ],
    tradeoffs: {
      use: 'S3 for any binary/unstructured file >100 KB; Search engines for user-facing search; Columnar stores for analytics dashboards.',
      avoid: 'Treating Elasticsearch as your primary source of truth—always treat it as a rebuildable secondary index synced from your primary DB.',
      breaks: 'Dual-write drift between primary SQL and Elasticsearch if you update them independently without CDC/Outbox.'
    },
    tools: ['AWS S3 / R2', 'Elasticsearch / Meilisearch', 'ClickHouse', 'TimescaleDB / Prometheus'],
    deepDive: 'Why is <strong>Columnar Storage</strong> (Parquet, ClickHouse, BigQuery) 50× faster for analytics? An OLTP query fetches <em>all columns of 1 row</em> (row-oriented). An analytics query runs <code>AVG(price)</code> over <em>1 column of 10M rows</em>—columnar layout reads only that single tightly compressed column off disk.',
    quiz: {
      q: 'Your app needs typo-tolerant product search across 5M items with filters for brand, price range, and rating. Where should search queries execute?',
      options: [
        'PostgreSQL using WHERE description LIKE "%keyword%"',
        'A dedicated search index (Elasticsearch/OpenSearch) synced from your primary DB via CDC/Outbox',
        'Directly on S3 JSON files'
      ],
      answer: 1,
      explain: 'Leading-wildcard LIKE queries force full table scans and lack relevance scoring or typo tolerance. An inverted-index search engine synced from the primary DB handles this in milliseconds.'
    }
  },
  {
    id: 'caching-layers',
    num: 18,
    module: 'm4',
    level: 'Core',
    readTime: '75s',
    title: 'The 5 Caching Layers',
    tldr: 'The fastest request is the one never sent. Push caching as close to the user as freshness and privacy allow.',
    hook: 'Your Redis cluster is pegged at 90% CPU serving the exact same public homepage JSON 40,000 times/sec—data that only changes every 60 seconds.',
    visualLabel: 'End-to-End Cache Hierarchy',
    beats: [
      { head: 'Layer 1–2: Client & CDN Edge', body: 'Browser Cache (0ms network!) and CDN Edge (5–20ms) serve static assets and public cacheable responses via Cache-Control, ETag, and stale-while-revalidate.' },
      { head: 'Layer 3–4: Local In-Process & Distributed Cache', body: 'Local RAM (Caffeine/LRU inside each app server: ~1µs, zero network, risks brief node inconsistency) vs. Distributed Cache (Redis/Memcached: ~0.5–1ms, shared truth across all app nodes).' },
      { head: 'Layer 5: Database Buffer Pool', body: 'Databases already cache hot disk pages in RAM (Postgres shared_buffers / InnoDB buffer pool). Don’t add Redis blindly before verifying your DB working set and indexes!' }
    ],
    tradeoffs: {
      use: 'Multi-tier caching (short-TTL local L1 + shared Redis L2) for ultra-hot config/feature flags; CDN for public read-heavy payloads.',
      avoid: 'Caching fast-changing per-user data in shared CDN layers or caching data with <50% hit ratio (adds latency + memory cost for little gain).',
      breaks: 'Stale data across tiers when invalidation hits Redis but forgets local in-process caches or CDN edges.'
    },
    tools: ['HTTP Cache-Control / ETag', 'Cloudflare CDN', 'Redis / Valkey', 'Caffeine (L1)'],
    deepDive: '<code>Cache-Control: max-age=30, stale-while-revalidate=300</code> is one of the highest-ROI headers on the web: users get instant 0ms/edge hits for 5 minutes while the browser/CDN silently refreshes the payload in the background.',
    quiz: {
      q: 'A single feature-flag JSON object is read 200,000 times/sec across 50 app servers and changes once a week. Where is the most efficient place to cache it?',
      options: [
        'In-process memory (L1) on each app server with a short refresh TTL or pub/sub invalidation',
        'Query PostgreSQL on every request',
        'Store it on S3 and download it per request'
      ],
      answer: 0,
      explain: '200k reads/sec of one key creates a hot-key bottleneck even on Redis. An in-process L1 cache serves it in nanoseconds with zero network hops.'
    }
  },
  {
    id: 'caching-strategies',
    num: 19,
    module: 'm4',
    level: 'Core',
    readTime: '95s',
    title: 'Caching Strategies: Aside, Through & Behind',
    tldr: 'Cache-Aside is the default for read-heavy apps; Write-Through keeps cache warm & consistent; Write-Behind trades durability for blazing write speed.',
    hook: 'You implemented Write-Behind caching to speed up analytics counters—then a Redis node rebooted before flushing its dirty buffer, permanently losing 40 seconds of writes.',
    labId: 'lab-cache-strategy',
    visualLabel: 'Cache Pattern Simulator',
    beats: [
      { head: 'Cache-Aside (Lazy Loading)', body: 'App checks Cache → on miss, reads DB → populates Cache → returns. On write: update DB, then DELETE (invalidate) the cache key—don’t update the cache directly, or concurrent writes will race and leave stale data!' },
      { head: 'Write-Through', body: 'Writes go to Cache AND synchronously to DB before returning OK. Reads are always warm and fresh, but every write pays double latency and caches data that may never be read.' },
      { head: 'Write-Behind (Write-Back) & Refresh-Ahead', body: 'Write-Behind acks immediately in Cache and flushes asynchronously to DB in batches (insane write throughput, risks data loss on crash). Refresh-Ahead proactively reloads hot keys right before TTL expires.' }
    ],
    tradeoffs: {
      use: 'Cache-Aside for 90% of general web apps; Write-Through for read-immediately-after-write consistency; Write-Behind for non-critical counters/telemetry.',
      avoid: 'Write-Behind for payments or orders (crash = lost committed data); writing without a TTL safety net.',
      breaks: 'Race condition on Cache-Aside: Request A misses, reads old value, pauses; Request B writes new value & deletes cache; Request A resumes and writes old value into cache (always set a TTL!).'
    },
    tools: ['Redis / Valkey', 'Memcached', 'DAX (DynamoDB Accelerator)', 'TTL'],
    deepDive: 'Why <strong>DELETE</strong> the cache key on DB write instead of <strong>SET</strong>ting the new value? Suppose Thread 1 writes v1 to DB, Thread 2 writes v2 to DB and sets cache=v2, then delayed Thread 1 sets cache=v1. Now DB=v2 while Cache=v1 forever! Deleting on write (plus a finite TTL) eliminates this permanent inversion.',
    quiz: {
      q: 'In Cache-Aside, when updating a user record in the database, what is the safest cache operation to perform?',
      options: [
        'Delete (invalidate) the cache key after updating the DB, and keep a reasonable TTL as a safety net',
        'Update the cache first, then update the DB without a TTL',
        'Never touch the cache on writes'
      ],
      answer: 0,
      explain: 'Updating DB then invalidating (deleting) the key avoids concurrent overwrite inversions, and a finite TTL bounds staleness if a delete fails.'
    }
  },
  {
    id: 'cache-eviction',
    num: 20,
    module: 'm4',
    level: 'Core',
    readTime: '75s',
    title: 'Eviction Policies & TTL Jitter',
    tldr: 'RAM is finite—LRU evicts least recently used keys, LFU protects frequently accessed items from one-time scans, and TTL jitter prevents synchronized expiration spikes.',
    hook: 'A nightly batch job scanned 2M cold user profiles through your LRU cache, wiping out all hot homepage keys and crashing your DB at 2:00 AM.',
    visualLabel: 'LRU vs LFU & TTL Jitter',
    beats: [
      { head: 'LRU (Least Recently Used)', body: 'Hash Map + Doubly Linked List gives O(1) get/put. Great for temporal locality (recent news/sessions), but vulnerable to "scan pollution" when a one-off batch sweeps through.' },
      { head: 'LFU & W-TinyLFU', body: 'Evicts least FREQUENTLY used keys so a one-time scan cannot kick out a 10,000-hits/min key. Modern caches (Caffeine, Redis LFU) decay counts over time so yesterday’s viral item eventually leaves.' },
      { head: 'TTL + Random Jitter', body: 'Never assign identical hard TTLs (e.g., exactly 3600s) to bulk-loaded keys—add ±10–20% random jitter so expirations spread smoothly over time.' }
    ],
    tradeoffs: {
      use: 'allkeys-lru as a solid default; allkeys-lfu (or W-TinyLFU) when hot items coexist with long-tail scans.',
      avoid: 'noeviction policy on a pure cache (writes fail with OOM errors once RAM fills); mixing ephemeral cache keys with durable queue/session state in the same Redis instance.',
      breaks: 'Evicting session/rate-limit keys unexpectedly if they share memory with cache keys—always run separate Redis instances for Cache vs. Durable State.'
    },
    tools: ['Redis maxmemory-policy', 'Caffeine (W-TinyLFU)', 'Memcached Slabs'],
    deepDive: 'Redis doesn’t run exact textbook LRU (a giant linked list costs too much pointer RAM). Instead it uses <strong>Approximated LRU</strong>: randomly sampling 5–10 keys and evicting the oldest among the sample—nearly identical hit rate at a fraction of the memory overhead.',
    quiz: {
      q: 'Why should you NEVER put both cached product pages and user auth sessions in the same LRU-evicting Redis instance?',
      options: [
        'Redis only allows one data type per server',
        'A spike in product-page cache entries can evict active user sessions, randomly logging users out',
        'Auth sessions cannot use TTLs'
      ],
      answer: 1,
      explain: 'Mixing expendable cache with stateful sessions lets cache pressure evict sessions. Isolate cache (eviction enabled) from state/locks (noeviction + persistence).'
    }
  },
  {
    id: 'cache-failure-modes',
    num: 21,
    module: 'm4',
    level: 'Intermediate',
    readTime: '95s',
    title: 'Cache Failure Modes: Stampede, Penetration & Hot Keys',
    tldr: 'Caching hides DB limits—until a single missing key, expired hot key, or cache outage unleashes 100× load straight onto your database.',
    hook: 'A single trending product key expired at 12:00:00. Within 200ms, 8,000 concurrent requests missed Redis, all queried PostgreSQL for the same row, and took the entire site offline.',
    labId: 'lab-cache-failure',
    visualLabel: 'Cache Crisis Lab',
    beats: [
      { head: 'Cache Stampede (Thundering Herd)', body: 'One hot key expires and thousands of requests hammer the DB simultaneously. Fix: Request Coalescing (singleflight / mutex lock so only 1 caller recomputes), probabilistic early refresh, or background refresh.' },
      { head: 'Cache Penetration', body: 'Attackers or bugs query non-existent IDs (user_id=-1). Every request misses cache AND hits DB! Fix: cache negative/null results with short TTL (30–60s) or put a Bloom Filter in front.' },
      { head: 'Cache Avalanche & Hot Keys', body: 'Avalanche: entire cache dies or thousands of keys expire at once (fix: TTL jitter, HA replicas, circuit breaker). Hot Key: 1 key gets 500k QPS and melts 1 Redis shard (fix: L1 local cache or key salting key#1..key#10).' }
    ],
    tradeoffs: {
      use: 'Singleflight/mutex locking for expensive queries; negative caching + Bloom Filters for public ID lookups; L1 cache for viral hot keys.',
      avoid: 'Letting cache failures fail-open blindly to an unprotected DB—if cache goes down at 100k QPS, your DB will die in seconds without load shedding.',
      breaks: 'Negative caching without a short TTL can hide newly created records; lock-based coalescing needs a short lock timeout in case the winner crashes.'
    },
    tools: ['Go singleflight', 'Bloom Filters', 'Redis Local Client Cache', 'TTL Jitter'],
    deepDive: 'A subtle prod defense is <strong>Probabilistic Early Recomputation (XFetch)</strong>: as a hot key approaches expiration, requests randomly roll a die weighted by remaining TTL and compute time. One lucky request refreshes the key <em>before</em> it expires—zero herd, zero distributed locks!',
    quiz: {
      q: 'A scraper is hammering /products/{random_fake_id} at 20,000 QPS. Your Redis hit rate drops to 2% and your SQL CPU hits 100%. What failure mode is this, and how do you stop it?',
      options: [
        'Cache Penetration — block invalid IDs with a Bloom Filter and/or cache "NOT_FOUND" nulls with a short TTL',
        'Cache Stampede — increase Redis RAM by 10×',
        'Write-Behind loss — switch to Write-Through caching'
      ],
      answer: 0,
      explain: 'Queries for non-existent keys bypass the cache completely (Penetration). A Bloom Filter rejects non-existent IDs in memory before DB, and short-TTL negative caching stops repeated lookups of the same bad ID.'
    }
  }
);

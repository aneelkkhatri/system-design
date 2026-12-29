window.SYS_SHORTS_LABS = (() => {
  'use strict';

  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content;
  }

  return {
    // 1. Latency & Tail Amplification Simulator (#2)
    'lab-latency'(mount) {
      let fanout = 10;
      let tailPct = 2;
      let lastStats = null;

      function runSim() {
        const samples = [];
        for (let i = 0; i < 200; i++) {
          let maxMs = 0;
          for (let c = 0; c < fanout; c++) {
            const isTail = Math.random() * 100 < tailPct;
            const ms = isTail ? 450 + Math.random() * 650 : 12 + Math.random() * 24;
            if (ms > maxMs) maxMs = ms;
          }
          samples.push(Math.round(maxMs));
        }
        samples.sort((a, b) => a - b);
        const avg = Math.round(samples.reduce((s, v) => s + v, 0) / samples.length);
        const p50 = samples[Math.floor(samples.length * 0.5)];
        const p95 = samples[Math.floor(samples.length * 0.95)];
        const p99 = samples[Math.floor(samples.length * 0.99)];
        const slowUsers = Math.round((samples.filter((v) => v >= 450).length / samples.length) * 100);
        const theoretical = Math.round((1 - Math.pow(1 - tailPct / 100, fanout)) * 100);
        lastStats = { avg, p50, p95, p99, slowUsers, theoretical };
        render();
      }

      function render() {
        const s = lastStats;
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-sliders">
              <div class="lab-slider-field">
                <label for="lat-fanout"><span>Parallel Service Calls (Fan-out)</span><strong>${fanout}</strong></label>
                <input id="lat-fanout" type="range" min="1" max="30" value="${fanout}">
              </div>
              <div class="lab-slider-field">
                <label for="lat-tail"><span>Per-Service Slow Tail Chance</span><strong>${tailPct}%</strong></label>
                <input id="lat-tail" type="range" min="1" max="10" value="${tailPct}">
              </div>
            </div>
            <div class="lab-metrics">
              <div class="lab-metric"><span class="lab-metric-label">Mean (Misleading!)</span><span class="lab-metric-val">${s.avg} ms</span></div>
              <div class="lab-metric"><span class="lab-metric-label">p50 Median</span><span class="lab-metric-val is-ok">${s.p50} ms</span></div>
              <div class="lab-metric"><span class="lab-metric-label">p99 Tail</span><span class="lab-metric-val ${s.p99 > 400 ? 'is-danger' : 'is-ok'}">${s.p99} ms</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Users Hitting Slow Tail</span><span class="lab-metric-val ${s.theoretical > 15 ? 'is-danger' : 'is-warn'}">${s.theoretical}%</span></div>
            </div>
            <div class="lab-controls">
              <button type="button" class="lab-btn lab-btn-primary" id="lat-rerun">Simulate 200 Page Loads</button>
              <span style="font-size:12px;color:var(--text-muted);">Formula: <code>1 − (1 − ${tailPct}%)^${fanout} = ${s.theoretical}%</code> hit a slow call</span>
            </div>
          </div>
        `;
        mount.querySelector('#lat-fanout').addEventListener('input', (e) => { fanout = Number(e.target.value); runSim(); });
        mount.querySelector('#lat-tail').addEventListener('input', (e) => { tailPct = Number(e.target.value); runSim(); });
        mount.querySelector('#lat-rerun').addEventListener('click', runSim);
      }
      runSim();
    },

    // 2. Availability Nines + Series vs Parallel (#3)
    'lab-availability'(mount) {
      let baseAvail = 99.9;
      let serialDeps = 3;
      let replicas = 2;

      function fmtDowntime(pct) {
        const minsPerYear = (1 - pct / 100) * 525600;
        if (minsPerYear >= 1440) return `${(minsPerYear / 1440).toFixed(1)} days/yr`;
        if (minsPerYear >= 60) return `${(minsPerYear / 60).toFixed(1)} hrs/yr`;
        if (minsPerYear >= 1) return `${minsPerYear.toFixed(1)} min/yr`;
        return `${(minsPerYear * 60).toFixed(1)} sec/yr`;
      }

      function render() {
        const p = baseAvail / 100;
        const serialP = Math.pow(p, serialDeps) * 100;
        const parallelP = (1 - Math.pow(1 - p, replicas)) * 100;

        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">Component SLA:</span>
              ${[99, 99.9, 99.95, 99.99].map((v) => `
                <button type="button" class="lab-btn ${baseAvail === v ? 'is-active' : ''}" data-av="${v}">${v}%</button>
              `).join('')}
            </div>
            <div class="lab-sliders">
              <div class="lab-slider-field">
                <label for="av-serial"><span>Dependencies in Series (A AND B)</span><strong>${serialDeps}</strong></label>
                <input id="av-serial" type="range" min="1" max="8" value="${serialDeps}">
              </div>
              <div class="lab-slider-field">
                <label for="av-parallel"><span>Active Replicas in Parallel (A OR B)</span><strong>${replicas}</strong></label>
                <input id="av-parallel" type="range" min="1" max="4" value="${replicas}">
              </div>
            </div>
            <div class="lab-metrics">
              <div class="lab-metric">
                <span class="lab-metric-label">Single Component</span>
                <span class="lab-metric-val">${baseAvail}%</span>
                <span class="lab-metric-label">${fmtDowntime(baseAvail)}</span>
              </div>
              <div class="lab-metric">
                <span class="lab-metric-label">${serialDeps} in Series (Worse!)</span>
                <span class="lab-metric-val is-danger">${serialP.toFixed(3)}%</span>
                <span class="lab-metric-label">${fmtDowntime(serialP)}</span>
              </div>
              <div class="lab-metric">
                <span class="lab-metric-label">${replicas} in Parallel (Resilient!)</span>
                <span class="lab-metric-val is-ok">${Math.min(99.9999, parallelP).toFixed(4)}%</span>
                <span class="lab-metric-label">${fmtDowntime(parallelP)}</span>
              </div>
            </div>
          </div>
        `;
        mount.querySelectorAll('[data-av]').forEach((b) => b.addEventListener('click', () => { baseAvail = Number(b.dataset.av); render(); }));
        mount.querySelector('#av-serial').addEventListener('input', (e) => { serialDeps = Number(e.target.value); render(); });
        mount.querySelector('#av-parallel').addEventListener('input', (e) => { replicas = Number(e.target.value); render(); });
      }
      render();
    },

    // 3. CAP & PACELC Partition Simulator (#4)
    'lab-cap'(mount) {
      let mode = 'CP';
      let partitioned = false;
      let usVal = 'v1 ($100)';
      let euVal = 'v1 ($100)';
      let ver = 1;
      let log = 'Healthy link: US and EU replicas stay in sync. Try cutting the network link!';

      function render() {
        const diverged = usVal !== euVal;
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn ${mode === 'CP' ? 'is-active' : ''}" id="cap-cp">CP Mode (Consistent)</button>
              <button type="button" class="lab-btn ${mode === 'AP' ? 'is-active' : ''}" id="cap-ap">AP Mode (Available)</button>
              <button type="button" class="lab-btn ${partitioned ? 'lab-btn-danger' : ''}" id="cap-cut">
                ${partitioned ? 'Heal Fiber Link' : 'Cut US↔EU Link'}
              </button>
            </div>
            <div class="lab-nodes-grid">
              <div class="lab-node is-healthy">
                <div class="lab-node-head"><span>US-East (Primary)</span><span>${partitioned ? 'ISOLATED' : 'SYNCED'}</span></div>
                <div style="font-family:var(--font-mono);font-size:15px;font-weight:800;">${usVal}</div>
                <button type="button" class="lab-btn" id="cap-write-us">Write to US</button>
              </div>
              <div class="lab-node ${partitioned ? (diverged ? 'is-hot' : 'is-down') : 'is-healthy'}">
                <div class="lab-node-head"><span>EU-West (Replica)</span><span>${partitioned ? 'PARTITIONED' : 'SYNCED'}</span></div>
                <div style="font-family:var(--font-mono);font-size:15px;font-weight:800;">${euVal}</div>
                <button type="button" class="lab-btn" id="cap-write-eu">Write to EU</button>
              </div>
            </div>
            <div class="lab-log">${log}</div>
          </div>
        `;
        mount.querySelector('#cap-cp').addEventListener('click', () => { mode = 'CP'; log = 'Switched to CP: during a partition, minority/unreachable side REJECTS writes to prevent divergence.'; render(); });
        mount.querySelector('#cap-ap').addEventListener('click', () => { mode = 'AP'; log = 'Switched to AP: during a partition, both sides accept writes locally—fast & available, but state diverges!'; render(); });
        mount.querySelector('#cap-cut').addEventListener('click', () => {
          partitioned = !partitioned;
          if (!partitioned) {
            const latest = `v${ver} (reconciled)`;
            usVal = latest;
            euVal = latest;
            log = 'Link healed! Replicas reconciled back to a single consistent state.';
          } else {
            log = '[PARTITION] US-East and EU-West are isolated. Try writing to EU now.';
          }
          render();
        });
        mount.querySelector('#cap-write-us').addEventListener('click', () => {
          ver += 1;
          const next = `v${ver} ($${100 + ver * 10})`;
          if (!partitioned) {
            usVal = next; euVal = next;
            log = mode === 'CP'
              ? `PACELC (EC): Committed ${next} to US & waited 90ms for EU sync ACK.`
              : `PACELC (EL): Committed ${next} to US in 2ms; EU updated asynchronously.`;
          } else if (mode === 'CP') {
            log = 'CP REJECTED write (503): Cannot reach quorum across partitioned link — Consistency preserved!';
          } else {
            usVal = next;
            log = `AP ACCEPTED write ${next} on US! EU still serves stale ${euVal}.`;
          }
          render();
        });
        mount.querySelector('#cap-write-eu').addEventListener('click', () => {
          ver += 1;
          const next = `v${ver} ($${100 + ver * 10})`;
          if (!partitioned) {
            usVal = next; euVal = next;
            log = `Synced ${next} across both EU and US.`;
          } else if (mode === 'CP') {
            log = 'CP REJECTED write on EU (503 Service Unavailable): Refuses to accept divergent writes while cut off from primary.';
          } else {
            euVal = next;
            log = `AP ACCEPTED write ${next} on EU! Conflict created: US has "${usVal}" while EU has "${euVal}".`;
          }
          render();
        });
      }
      render();
    },

    // 4. Back-of-the-Envelope Estimator (#5)
    'lab-estimation'(mount) {
      let dauM = 10; // Millions
      let reqPerUser = 20;
      let payloadKB = 4;

      function render() {
        const dailyReqs = dauM * 1e6 * reqPerUser;
        const avgQps = Math.round(dailyReqs / 86400);
        const peakQps = avgQps * 3;
        const bwMBs = ((peakQps * payloadKB) / 1024).toFixed(1);
        const storage5YrTB = ((dailyReqs * 0.1 * payloadKB * 365 * 5) / (1024 * 1024 * 1024)).toFixed(2); // assuming 10% writes

        let advice = 'Single vertical Postgres + Redis easily handles this load.';
        if (peakQps > 50000) advice = 'High traffic: needs CDN + Redis Cluster + Read Replicas + Sharded DB.';
        else if (peakQps > 5000) advice = 'Moderate-high traffic: add Redis cache + 2–3 read replicas behind L7 LB.';

        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-sliders">
              <div class="lab-slider-field">
                <label for="est-dau"><span>Daily Active Users</span><strong>${dauM}M</strong></label>
                <input id="est-dau" type="range" min="1" max="100" value="${dauM}">
              </div>
              <div class="lab-slider-field">
                <label for="est-req"><span>Requests / User / Day</span><strong>${reqPerUser}</strong></label>
                <input id="est-req" type="range" min="2" max="100" value="${reqPerUser}">
              </div>
              <div class="lab-slider-field">
                <label for="est-kb"><span>Avg Payload Size</span><strong>${payloadKB} KB</strong></label>
                <input id="est-kb" type="range" min="1" max="100" value="${payloadKB}">
              </div>
            </div>
            <div class="lab-metrics">
              <div class="lab-metric"><span class="lab-metric-label">Avg QPS</span><span class="lab-metric-val">${avgQps.toLocaleString()}</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Peak QPS (3×)</span><span class="lab-metric-val is-warn">${peakQps.toLocaleString()}</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Peak Bandwidth</span><span class="lab-metric-val">${bwMBs} MB/s</span></div>
              <div class="lab-metric"><span class="lab-metric-label">5-Yr Write Storage</span><span class="lab-metric-val is-ok">${storage5YrTB} TB</span></div>
            </div>
            <div class="lab-log"><strong>Architecture Signal:</strong> ${advice}</div>
          </div>
        `;
        mount.querySelector('#est-dau').addEventListener('input', (e) => { dauM = Number(e.target.value); render(); });
        mount.querySelector('#est-req').addEventListener('input', (e) => { reqPerUser = Number(e.target.value); render(); });
        mount.querySelector('#est-kb').addEventListener('input', (e) => { payloadKB = Number(e.target.value); render(); });
      }
      render();
    },

    // 5. Load Balancer Simulator (#8)
    'lab-loadbalancer'(mount) {
      let algo = 'least';
      let rrIdx = 0;
      const servers = [
        { id: 'S1', active: 1, total: 1, healthy: true },
        { id: 'S2', active: 5, total: 5, healthy: true },
        { id: 'S3', active: 1, total: 1, healthy: true }
      ];
      let log = 'S2 is currently busy with 5 slow requests. Send requests and compare Round Robin vs Least Connections!';

      function sendReq(weight) {
        const alive = servers.filter((s) => s.healthy);
        if (!alive.length) {
          log = '503 Bad Gateway — all backend servers failed health checks!';
          render();
          return;
        }
        let target;
        if (algo === 'rr') {
          target = alive[rrIdx % alive.length];
          rrIdx += 1;
        } else {
          target = alive.reduce((best, s) => (s.active < best.active ? s : best), alive[0]);
        }
        target.active += weight;
        target.total += 1;
        log = `Routed ${weight === 3 ? 'HEAVY PDF (+3 load)' : 'Fast API (+1 load)'} → ${target.id} via ${algo === 'rr' ? 'Round Robin' : 'Least Connections'}.`;
        render();
      }

      function render() {
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn ${algo === 'rr' ? 'is-active' : ''}" id="lb-rr">Round Robin</button>
              <button type="button" class="lab-btn ${algo === 'least' ? 'is-active' : ''}" id="lb-lc">Least Connections</button>
              <button type="button" class="lab-btn lab-btn-primary" id="lb-fast">+ Fast Req</button>
              <button type="button" class="lab-btn" id="lb-heavy">+ Heavy Req</button>
              <button type="button" class="lab-btn" id="lb-drain">Drain 1 Tick</button>
            </div>
            <div class="lab-nodes-grid">
              ${servers.map((s, idx) => {
                const pct = Math.min(100, s.active * 12);
                const cls = !s.healthy ? 'is-down' : pct >= 75 ? 'is-hot' : 'is-healthy';
                const barCls = pct >= 75 ? 'is-danger' : pct >= 45 ? 'is-warn' : 'is-ok';
                return `
                  <div class="lab-node ${cls}">
                    <div class="lab-node-head">
                      <span>${s.id} (${s.healthy ? 'UP' : 'DOWN'})</span>
                      <span>Load: ${s.active}</span>
                    </div>
                    <div class="lab-bar-track"><div class="lab-bar-fill ${barCls}" style="width:${s.healthy ? pct : 0}%"></div></div>
                    <button type="button" class="lab-btn" data-toggle-srv="${idx}" style="font-size:11px;padding:3px 8px;min-height:26px;">
                      ${s.healthy ? 'Kill Node' : 'Revive Node'}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="lab-log">${log}</div>
          </div>
        `;
        mount.querySelector('#lb-rr').addEventListener('click', () => { algo = 'rr'; render(); });
        mount.querySelector('#lb-lc').addEventListener('click', () => { algo = 'least'; render(); });
        mount.querySelector('#lb-fast').addEventListener('click', () => sendReq(1));
        mount.querySelector('#lb-heavy').addEventListener('click', () => sendReq(3));
        mount.querySelector('#lb-drain').addEventListener('click', () => {
          servers.forEach((s) => { if (s.active > 0) s.active = Math.max(0, s.active - 2); });
          log = 'Completed in-flight requests across backends.';
          render();
        });
        mount.querySelectorAll('[data-toggle-srv]').forEach((b) => {
          b.addEventListener('click', () => {
            const s = servers[Number(b.dataset.toggleSrv)];
            s.healthy = !s.healthy;
            if (!s.healthy) s.active = 0;
            log = s.healthy ? `${s.id} passed /healthz and rejoined pool.` : `${s.id} failed /healthz — LB evicted it automatically!`;
            render();
          });
        });
      }
      render();
    },

    // 6. B-Tree vs LSM-Tree Lab (#12)
    'lab-storage-engine'(mount) {
      let btreeIops = 0;
      let btreePagesSplit = 0;
      let lsmMem = 0;
      let lsmTables = 1;
      let lsmSeqWrites = 0;
      let log = 'Click "Burst 10 Random Writes" or "Point Read" to compare in-place B-Tree pages vs append-only LSM MemTable/SSTables.';

      function render() {
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn lab-btn-primary" id="se-write">Burst 10 Random Writes</button>
              <button type="button" class="lab-btn" id="se-read">Run Point Read</button>
              <button type="button" class="lab-btn" id="se-compact">Run LSM Compaction</button>
            </div>
            <div class="lab-nodes-grid">
              <div class="lab-node ${btreeIops > 60 ? 'is-hot' : 'is-healthy'}">
                <div class="lab-node-head"><span>B-Tree (In-Place)</span><span>Predictable Reads</span></div>
                <div style="font-size:12.5px;color:var(--text-secondary);">Random Disk IOPS: <strong>${btreeIops}</strong></div>
                <div style="font-size:12.5px;color:var(--text-secondary);">Page Splits: <strong>${btreePagesSplit}</strong></div>
                <div style="font-size:12px;color:var(--ok);">Read Cost: ~3 page hops (O(log N))</div>
              </div>
              <div class="lab-node ${lsmTables > 5 ? 'is-hot' : 'is-healthy'}">
                <div class="lab-node-head"><span>LSM-Tree (Append)</span><span>Blazing Writes</span></div>
                <div style="font-size:12.5px;color:var(--text-secondary);">MemTable: <strong>${lsmMem}/20</strong> · Seq Disk I/O: <strong>${lsmSeqWrites}</strong></div>
                <div style="font-size:12.5px;color:var(--text-secondary);">Immutable SSTables: <strong>${lsmTables}</strong></div>
                <div style="font-size:12px;color:${lsmTables > 4 ? 'var(--warn)' : 'var(--ok)'};">Read checks MemTable + ${lsmTables} SSTable(s) (Bloom filtered)</div>
              </div>
            </div>
            <div class="lab-log">${log}</div>
          </div>
        `;
        mount.querySelector('#se-write').addEventListener('click', () => {
          btreeIops += 24; // random leaf reads + dirty page writes + WAL
          btreePagesSplit += 2;
          lsmMem += 10;
          lsmSeqWrites += 1; // 1 sequential WAL append
          if (lsmMem >= 20) {
            lsmMem = 0;
            lsmTables += 1;
            log = '10 random writes: B-Tree triggered 24 random IOPS + 2 page splits! LSM appended sequentially to WAL & flushed a new immutable SSTable.';
          } else {
            log = '10 random writes: B-Tree modified scattered 16KB disk pages (24 random IOPS); LSM buffered in RAM MemTable + 1 sequential WAL append!';
          }
          render();
        });
        mount.querySelector('#se-read').addEventListener('click', () => {
          log = `Point Read: B-Tree jumped straight to leaf in 3 hops (0.4ms). LSM checked MemTable + Bloom Filters across ${lsmTables} SSTable(s) (${(0.3 + lsmTables * 0.18).toFixed(1)}ms).`;
          render();
        });
        mount.querySelector('#se-compact').addEventListener('click', () => {
          const before = lsmTables;
          lsmTables = 1;
          log = `LSM Compaction merged ${before} SSTables into 1 clean sorted file, reclaiming deleted/overwritten keys and restoring fast reads!`;
          render();
        });
      }
      render();
    },

    // 7. Consistent Hashing Ring Lab (#14)
    'lab-consistent-hash'(mount) {
      let nodeCount = 3;
      const totalKeys = 24;

      function getNodeMod(k, n) { return k % n; }
      function getNodeRing(k, n) {
        // deterministic positions on 0..359 ring using 2 vnodes per node
        const vnodes = [];
        const angles = [20, 140, 260, 80, 200, 320, 50, 170, 290, 110, 230, 350];
        for (let i = 0; i < n; i++) {
          vnodes.push({ angle: angles[i * 2], node: i });
          vnodes.push({ angle: angles[i * 2 + 1], node: i });
        }
        vnodes.sort((a, b) => a.angle - b.angle);
        const keyAngle = (k * 15 + 7) % 360;
        const found = vnodes.find((v) => v.angle >= keyAngle) || vnodes[0];
        return found.node;
      }

      function compareShift(fromN, toN) {
        let modMoved = 0;
        let ringMoved = 0;
        for (let k = 0; k < totalKeys; k++) {
          if (getNodeMod(k, fromN) !== getNodeMod(k, toN)) modMoved++;
          if (getNodeRing(k, fromN) !== getNodeRing(k, toN)) ringMoved++;
        }
        return {
          modPct: Math.round((modMoved / totalKeys) * 100),
          ringPct: Math.round((ringMoved / totalKeys) * 100)
        };
      }

      let lastDiff = { modPct: 0, ringPct: 0, note: 'Change shard count (3 → 4 → 5) to compare key movement!' };

      function setNodes(next) {
        if (next === nodeCount) return;
        const diff = compareShift(nodeCount, next);
        lastDiff = {
          modPct: diff.modPct,
          ringPct: diff.ringPct,
          note: `Scaled ${nodeCount} → ${next} nodes: Modulo (% N) remapped ${diff.modPct}% of keys (cache miss storm!), while Consistent Hashing moved only ${diff.ringPct}%!`
        };
        nodeCount = next;
        render();
      }

      function render() {
        const colors = ['#1f6f54', '#c2410c', '#9a5b08', '#3b5bdb', '#b4232a'];
        const counts = Array(nodeCount).fill(0);
        for (let k = 0; k < totalKeys; k++) counts[getNodeRing(k, nodeCount)]++;

        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">Active Shards:</span>
              ${[3, 4, 5].map((n) => `<button type="button" class="lab-btn ${nodeCount === n ? 'is-active' : ''}" data-ch-n="${n}">${n} Nodes</button>`).join('')}
            </div>
            <div class="lab-metrics">
              <div class="lab-metric"><span class="lab-metric-label">Modulo (% N) Moved</span><span class="lab-metric-val is-danger">${lastDiff.modPct}%</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Consistent Hash Moved</span><span class="lab-metric-val is-ok">${lastDiff.ringPct}%</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Keys per Shard (Ring)</span><span class="lab-metric-val" style="font-size:13px;">${counts.map((c, i) => `S${i + 1}:${c}`).join(' · ')}</span></div>
            </div>
            <div class="lab-nodes-grid">
              ${counts.map((c, i) => `
                <div class="lab-node" style="border-left:4px solid ${colors[i]};">
                  <div class="lab-node-head"><span>Shard ${i + 1}</span><span>${c}/${totalKeys} keys</span></div>
                  <div class="lab-bar-track"><div class="lab-bar-fill" style="width:${Math.round((c / totalKeys) * 100)}%;background:${colors[i]};"></div></div>
                </div>
              `).join('')}
            </div>
            <div class="lab-log">${lastDiff.note}</div>
          </div>
        `;
        mount.querySelectorAll('[data-ch-n]').forEach((b) => b.addEventListener('click', () => setNodes(Number(b.dataset.chN))));
      }
      render();
    },

    // 8. Caching Strategies Lab (#19)
    'lab-cache-strategy'(mount) {
      let strat = 'aside';
      let cacheVal = null;
      let dbVal = 'v1';
      let dirty = false;
      let ver = 1;
      let dbHits = 0;
      let log = 'Try Read, Write, and Crash Cache under each strategy to feel the latency & durability trade-offs!';

      function render() {
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn ${strat === 'aside' ? 'is-active' : ''}" data-cs="aside">Cache-Aside</button>
              <button type="button" class="lab-btn ${strat === 'through' ? 'is-active' : ''}" data-cs="through">Write-Through</button>
              <button type="button" class="lab-btn ${strat === 'behind' ? 'is-active' : ''}" data-cs="behind">Write-Behind</button>
            </div>
            <div class="lab-controls">
              <button type="button" class="lab-btn lab-btn-primary" id="cs-read">Read Key</button>
              <button type="button" class="lab-btn lab-btn-ok" id="cs-write">Write New Version</button>
              <button type="button" class="lab-btn lab-btn-danger" id="cs-crash">Crash Cache</button>
            </div>
            <div class="lab-nodes-grid">
              <div class="lab-node ${dirty ? 'is-hot' : 'is-healthy'}">
                <div class="lab-node-head"><span>Redis Cache</span><span>${dirty ? 'UNFLUSHED DIRTY!' : cacheVal ? 'WARM' : 'EMPTY'}</span></div>
                <div style="font-family:var(--font-mono);font-size:15px;font-weight:800;">${cacheVal || '(miss)'}</div>
              </div>
              <div class="lab-node is-healthy">
                <div class="lab-node-head"><span>Primary DB</span><span>Total DB Ops: ${dbHits}</span></div>
                <div style="font-family:var(--font-mono);font-size:15px;font-weight:800;">${dbVal}</div>
              </div>
            </div>
            <div class="lab-log">${log}</div>
          </div>
        `;
        mount.querySelectorAll('[data-cs]').forEach((b) => b.addEventListener('click', () => {
          strat = b.dataset.cs;
          log = strat === 'aside' ? 'Cache-Aside: lazy populate on read miss; invalidate cache on DB write.'
              : strat === 'through' ? 'Write-Through: writes update Cache + DB synchronously.'
              : 'Write-Behind: writes ACK immediately in Cache and flush lazily to DB (fast, but risky on crash!).';
          render();
        }));
        mount.querySelector('#cs-read').addEventListener('click', () => {
          if (cacheVal) {
            log = `[HIT · 0.5ms] Returned ${cacheVal} from cache without touching DB.`;
          } else {
            dbHits++;
            cacheVal = dbVal;
            log = `[MISS · 15ms] Fetched ${dbVal} from DB and populated cache.`;
          }
          render();
        });
        mount.querySelector('#cs-write').addEventListener('click', () => {
          ver++;
          const nv = `v${ver}`;
          if (strat === 'aside') {
            dbHits++; dbVal = nv; cacheVal = null; dirty = false;
            log = `[CACHE-ASIDE · 14ms] Wrote ${nv} to DB and invalidated cache key.`;
          } else if (strat === 'through') {
            dbHits++; dbVal = nv; cacheVal = nv; dirty = false;
            log = `[WRITE-THROUGH · 18ms] Synchronously updated Cache and DB to ${nv}.`;
          } else {
            cacheVal = nv; dirty = true;
            log = `[WRITE-BEHIND · 0.6ms] ACKed ${nv} in RAM. DB still holds ${dbVal} until async flush — try crashing cache.`;
          }
          render();
        });
        mount.querySelector('#cs-crash').addEventListener('click', () => {
          const lost = dirty ? `[DATA LOSS] Unflushed ${cacheVal} lost permanently — DB only has ${dbVal}.` : `[RECOVERED] Cache restarted empty with zero data loss (DB holds ${dbVal}).`;
          cacheVal = null;
          dirty = false;
          log = lost;
          render();
        });
      }
      render();
    },

    // 9. Cache Failure Modes Lab (#21)
    'lab-cache-failure'(mount) {
      let crisis = 'stampede';
      let defenseOn = false;

      function render() {
        const scenarios = {
          stampede: {
            title: 'Cache Stampede (Hot Key Expires)',
            defenseName: 'Singleflight / Mutex Lock',
            unprotectedDb: 98,
            protectedDb: 4,
            unprotectedMsg: '[UNPROTECTED] 5,000 concurrent requests miss expired key #42 and all query Postgres simultaneously.',
            protectedMsg: '[PROTECTED] Singleflight lets 1 caller query Postgres; the other 4,999 wait 12ms and share the refreshed result.'
          },
          penetration: {
            title: 'Cache Penetration (Fake IDs)',
            defenseName: 'Bloom Filter + Null Cache',
            unprotectedDb: 95,
            protectedDb: 1,
            unprotectedMsg: '[UNPROTECTED] Scraper queries /user/-99999 at 15k QPS — never cached, 100% pass straight through to Postgres.',
            protectedMsg: '[PROTECTED] Bloom Filter rejects absent IDs in RAM in 0.01ms (0% false negatives) — DB load stays flat.'
          },
          hotkey: {
            title: 'Viral Hot Key (1 Key = 300k QPS)',
            defenseName: 'In-Process L1 Cache + Salting',
            unprotectedDb: 92,
            protectedDb: 6,
            unprotectedMsg: '[UNPROTECTED] One hot key routes to a single Redis shard, saturating its NIC and thread while peers sit idle.',
            protectedMsg: '[PROTECTED] A 5-second in-process L1 cache on each app server absorbs 99% of reads locally before Redis is hit.'
          }
        };
        const sc = scenarios[crisis];
        const load = defenseOn ? sc.protectedDb : sc.unprotectedDb;

        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn ${crisis === 'stampede' ? 'is-active' : ''}" data-cf="stampede">Stampede</button>
              <button type="button" class="lab-btn ${crisis === 'penetration' ? 'is-active' : ''}" data-cf="penetration">Penetration</button>
              <button type="button" class="lab-btn ${crisis === 'hotkey' ? 'is-active' : ''}" data-cf="hotkey">Hot Key</button>
              <button type="button" class="lab-btn ${defenseOn ? 'lab-btn-ok' : 'lab-btn-danger'}" id="cf-toggle">
                ${defenseOn ? `Defense ON: ${sc.defenseName}` : `Enable: ${sc.defenseName}`}
              </button>
            </div>
            <div class="lab-node ${defenseOn ? 'is-healthy' : 'is-down'}">
              <div class="lab-node-head">
                <span>${crisis === 'hotkey' ? 'Redis Shard #3 CPU' : 'Primary Database Load'}</span>
                <span>${load}%</span>
              </div>
              <div class="lab-bar-track"><div class="lab-bar-fill ${defenseOn ? 'is-ok' : 'is-danger'}" style="width:${load}%"></div></div>
            </div>
            <div class="lab-log">${defenseOn ? sc.protectedMsg : sc.unprotectedMsg}</div>
          </div>
        `;
        mount.querySelectorAll('[data-cf]').forEach((b) => b.addEventListener('click', () => { crisis = b.dataset.cf; defenseOn = false; render(); }));
        mount.querySelector('#cf-toggle').addEventListener('click', () => { defenseOn = !defenseOn; render(); });
      }
      render();
    },

    // 10. Queue vs Kafka Event Stream Lab (#22)
    'lab-queue-vs-stream'(mount) {
      let mode = 'stream';
      let events = ['Order#101', 'Order#102', 'Order#103'];
      let nextNum = 104;
      let billingOff = 0;
      let analyticsOff = 0;
      let log = 'Compare how Billing and Analytics consume the same events in a Queue vs an Event Stream (Kafka).';

      function render() {
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn ${mode === 'queue' ? 'is-active' : ''}" id="qs-q">Message Queue (SQS)</button>
              <button type="button" class="lab-btn ${mode === 'stream' ? 'is-active' : ''}" id="qs-s">Event Stream (Kafka)</button>
              <button type="button" class="lab-btn lab-btn-primary" id="qs-pub">+ Publish Event</button>
              ${mode === 'stream' ? '<button type="button" class="lab-btn" id="qs-replay">↺ Replay Analytics from Offset 0</button>' : ''}
            </div>
            <div class="lab-node is-healthy">
              <div class="lab-node-head"><span>${mode === 'queue' ? 'Queue Buffer (Deletes on ACK)' : 'Immutable Partition Log (Retained)'}</span><span>${events.length} items</span></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;font-family:var(--font-mono);font-size:11.5px;">
                ${events.length ? events.map((ev, i) => `<span style="padding:2px 7px;border:1px solid var(--border-strong);background:var(--bg-elevated);border-radius:3px;">[${i}] ${ev}</span>`).join('') : '<span style="color:var(--text-muted);">(empty — consumed & deleted)</span>'}
              </div>
            </div>
            <div class="lab-nodes-grid">
              <div class="lab-node">
                <div class="lab-node-head"><span>Billing Service</span><span>${mode === 'stream' ? `Offset: ${billingOff}/${events.length}` : 'Competing'}</span></div>
                <button type="button" class="lab-btn" id="qs-c1">Consume Next</button>
              </div>
              <div class="lab-node">
                <div class="lab-node-head"><span>Analytics Service</span><span>${mode === 'stream' ? `Offset: ${analyticsOff}/${events.length}` : 'Competing'}</span></div>
                <button type="button" class="lab-btn" id="qs-c2">Consume Next</button>
              </div>
            </div>
            <div class="lab-log">${log}</div>
          </div>
        `;
        mount.querySelector('#qs-q').addEventListener('click', () => { mode = 'queue'; events = ['Order#101', 'Order#102', 'Order#103']; log = 'Switched to Queue: once Billing consumes Order#101, it is DELETED—Analytics never sees it!'; render(); });
        mount.querySelector('#qs-s').addEventListener('click', () => { mode = 'stream'; events = ['Order#101', 'Order#102', 'Order#103']; billingOff = 0; analyticsOff = 0; log = 'Switched to Event Stream: each consumer group tracks its own offset independently and can replay!'; render(); });
        mount.querySelector('#qs-pub').addEventListener('click', () => {
          const ev = `Order#${nextNum++}`;
          events.push(ev);
          log = `Published ${ev} to ${mode === 'queue' ? 'Queue' : 'Kafka Partition 0'}.`;
          render();
        });
        mount.querySelector('#qs-c1').addEventListener('click', () => {
          if (mode === 'queue') {
            const ev = events.shift();
            log = ev ? `Billing ACKed & DELETED ${ev} from Queue. Analytics cannot read it now.` : 'Queue is empty!';
          } else if (billingOff < events.length) {
            log = `Billing read [${billingOff}] ${events[billingOff]} (log intact for Analytics!).`;
            billingOff++;
          } else log = 'Billing is caught up to latest offset.';
          render();
        });
        mount.querySelector('#qs-c2').addEventListener('click', () => {
          if (mode === 'queue') {
            const ev = events.shift();
            log = ev ? `Analytics ACKed & DELETED ${ev} — now Billing missed it! (Needs SNS fan-out for multi-service queues.)` : 'Queue is empty!';
          } else if (analyticsOff < events.length) {
            log = `Analytics read [${analyticsOff}] ${events[analyticsOff]} at its own independent pace.`;
            analyticsOff++;
          } else log = 'Analytics is caught up to latest offset.';
          render();
        });
        const rep = mount.querySelector('#qs-replay');
        if (rep) rep.addEventListener('click', () => { analyticsOff = 0; log = '↺ Reset Analytics consumer group to Offset 0 — ready to replay entire history!'; render(); });
      }
      render();
    },

    // 11. Live Token Bucket Rate Limiter (#27)
    'lab-rate-limiter'(mount) {
      const capacity = 8;
      let tokens = 8;
      let allowed = 0;
      let rejected = 0;
      let log = 'Bucket holds 8 tokens & refills +1 token/sec. Spam "Send Request" or "Burst 5×" to trigger HTTP 429!';

      const timer = setInterval(() => {
        if (tokens < capacity) {
          tokens += 1;
          render();
        }
      }, 1000);

      function fire(n) {
        let ok = 0;
        let fail = 0;
        for (let i = 0; i < n; i++) {
          if (tokens > 0) { tokens--; allowed++; ok++; }
          else { rejected++; fail++; }
        }
        log = fail > 0
          ? `[429 THROTTLED] Allowed ${ok}, rejected ${fail} with HTTP 429 Too Many Requests (Retry-After: 1s).`
          : `[200 OK] Consumed ${ok} token${ok > 1 ? 's' : ''}; ${tokens} remaining in bucket.`;
        render();
      }

      function render() {
        const dots = Array.from({ length: capacity }, (_, i) => `<span class="token-dot ${i < tokens ? '' : 'is-empty'}"></span>`).join('');
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn lab-btn-primary" id="rl-one">Send Request</button>
              <button type="button" class="lab-btn lab-btn-danger" id="rl-burst">Burst 5× Requests</button>
              <span style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);">Refill: +1 token/sec</span>
            </div>
            <div class="token-dots" aria-label="${tokens} of ${capacity} tokens available">${dots}</div>
            <div class="lab-metrics">
              <div class="lab-metric"><span class="lab-metric-label">Tokens Left</span><span class="lab-metric-val ${tokens === 0 ? 'is-danger' : 'is-ok'}">${tokens} / ${capacity}</span></div>
              <div class="lab-metric"><span class="lab-metric-label">200 Allowed</span><span class="lab-metric-val is-ok">${allowed}</span></div>
              <div class="lab-metric"><span class="lab-metric-label">429 Throttled</span><span class="lab-metric-val ${rejected ? 'is-danger' : ''}">${rejected}</span></div>
            </div>
            <div class="lab-log">${log}</div>
          </div>
        `;
        mount.querySelector('#rl-one').addEventListener('click', () => fire(1));
        mount.querySelector('#rl-burst').addEventListener('click', () => fire(5));
      }
      render();
      return () => clearInterval(timer);
    },

    // 12. Raft Quorum & Leader Election Lab (#29)
    'lab-raft'(mount) {
      const nodes = [
        { id: 'N1', alive: true, role: 'Leader' },
        { id: 'N2', alive: true, role: 'Follower' },
        { id: 'N3', alive: true, role: 'Follower' },
        { id: 'N4', alive: true, role: 'Follower' },
        { id: 'N5', alive: true, role: 'Follower' }
      ];
      let term = 1;
      let log = '5-node Raft cluster (Quorum = 3). Click any node to kill or revive it and test fault tolerance!';

      function reconcile() {
        const aliveNodes = nodes.filter((n) => n.alive);
        const hasQuorum = aliveNodes.length >= 3;
        const leader = aliveNodes.find((n) => n.role === 'Leader');
        if (!hasQuorum) {
          nodes.forEach((n) => { if (n.alive) n.role = 'Candidate (No Quorum)'; });
          log = `[NO QUORUM] ${aliveNodes.length}/5 nodes alive (< 3 required). Cluster halts writes to prevent split-brain.`;
        } else if (!leader) {
          term += 1;
          aliveNodes[0].role = 'Leader';
          aliveNodes.slice(1).forEach((n) => { n.role = 'Follower'; });
          log = `[ELECTED · TERM ${term}] ${aliveNodes[0].id} won ${aliveNodes.length}/5 majority votes and took leadership.`;
        } else {
          aliveNodes.forEach((n) => { if (n !== leader) n.role = 'Follower'; });
          log = `[QUORUM OK] ${aliveNodes.length}/5 alive. ${leader.id} commits log entries safely in Term ${term}.`;
        }
      }

      function render() {
        const aliveCount = nodes.filter((n) => n.alive).length;
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-nodes-grid" style="grid-template-columns:repeat(auto-fit,minmax(105px,1fr));">
              ${nodes.map((n, i) => `
                <button type="button" class="lab-node ${!n.alive ? 'is-down' : n.role === 'Leader' ? 'is-hot' : 'is-healthy'}" data-raft-i="${i}" style="text-align:left;">
                  <div class="lab-node-head"><span>${n.id}</span><span>${n.alive ? 'UP' : 'DEAD'}</span></div>
                  <div style="font-size:11.5px;font-weight:600;color:var(--text-secondary);">${n.alive ? n.role : 'Offline'}</div>
                </button>
              `).join('')}
            </div>
            <div class="lab-metrics">
              <div class="lab-metric"><span class="lab-metric-label">Alive / Quorum</span><span class="lab-metric-val ${aliveCount >= 3 ? 'is-ok' : 'is-danger'}">${aliveCount} / 3 needed</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Election Term</span><span class="lab-metric-val">#${term}</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Write Status</span><span class="lab-metric-val ${aliveCount >= 3 ? 'is-ok' : 'is-danger'}">${aliveCount >= 3 ? 'ACCEPTING' : 'HALTED'}</span></div>
            </div>
            <div class="lab-log">${log}</div>
          </div>
        `;
        mount.querySelectorAll('[data-raft-i]').forEach((b) => {
          b.addEventListener('click', () => {
            const n = nodes[Number(b.dataset.raftI)];
            n.alive = !n.alive;
            if (!n.alive) n.role = 'Offline';
            reconcile();
            render();
          });
        });
      }
      render();
    },

    // 13. Circuit Breaker State Machine (#33)
    'lab-circuit-breaker'(mount) {
      let cbState = 'CLOSED'; // CLOSED | OPEN | HALF-OPEN
      let failures = 0;
      const threshold = 3;
      let log = 'Circuit is CLOSED (normal traffic). Inject 3 consecutive downstream failures to watch it trip OPEN!';

      function callService(succeeds) {
        if (cbState === 'OPEN') {
          log = '[OPEN · FAST FAIL 0.5ms] Skipped dead downstream and returned cached fallback immediately.';
          render();
          return;
        }
        if (cbState === 'HALF-OPEN') {
          if (succeeds) {
            cbState = 'CLOSED';
            failures = 0;
            log = '[CLOSED] Probe succeeded — normal traffic resumed.';
          } else {
            cbState = 'OPEN';
            log = '[OPEN] Probe failed — breaker tripped back to OPEN to protect caller threads.';
          }
          render();
          return;
        }
        if (succeeds) {
          failures = 0;
          log = '[200 OK · 18ms] Downstream healthy; failure counter reset to 0.';
        } else {
          failures += 1;
          if (failures >= threshold) {
            cbState = 'OPEN';
            log = `[TRIPPED OPEN] ${failures}/${threshold} consecutive failures reached — subsequent calls fail fast.`;
          } else {
            log = `[TIMEOUT · 2,000ms] Failure ${failures}/${threshold} recorded.`;
          }
        }
        render();
      }

      function render() {
        const stCls = cbState === 'CLOSED' ? 'is-ok' : cbState === 'OPEN' ? 'is-danger' : 'is-warn';
        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn lab-btn-ok" id="cb-ok">Send Healthy Call</button>
              <button type="button" class="lab-btn lab-btn-danger" id="cb-fail">Inject Timeout / 500</button>
              ${cbState === 'OPEN' ? '<button type="button" class="lab-btn lab-btn-primary" id="cb-cool">Cooldown Elapsed (Half-Open)</button>' : ''}
            </div>
            <div class="lab-metrics">
              <div class="lab-metric"><span class="lab-metric-label">Breaker State</span><span class="lab-metric-val ${stCls}">${cbState}</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Consecutive Fails</span><span class="lab-metric-val">${failures} / ${threshold}</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Caller Latency</span><span class="lab-metric-val">${cbState === 'OPEN' ? '<1 ms (fallback)' : '18–2000 ms'}</span></div>
            </div>
            <div class="lab-log">${log}</div>
          </div>
        `;
        mount.querySelector('#cb-ok').addEventListener('click', () => callService(true));
        mount.querySelector('#cb-fail').addEventListener('click', () => callService(false));
        const cool = mount.querySelector('#cb-cool');
        if (cool) cool.addEventListener('click', () => { cbState = 'HALF-OPEN'; log = '[HALF-OPEN] Send 1 probe call (Healthy or Fail) to test downstream recovery.'; render(); });
      }
      render();
    },

    // 14. Retry Storm vs Exponential Backoff + Full Jitter (#36)
    'lab-retry-storm'(mount) {
      let policy = 'fixed';
      function getBuckets(pol) {
        // 16 time slots across 16s for 1,000 failed clients
        if (pol === 'fixed') return [1000, 0, 1000, 0, 1000, 0, 1000, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        if (pol === 'exp') return [0, 1000, 0, 1000, 0, 0, 0, 1000, 0, 0, 0, 0, 0, 0, 0, 1000];
        return [140, 155, 130, 165, 145, 125, 150, 135, 110, 125, 105, 95, 85, 80, 75, 70];
      }

      function render() {
        const buckets = getBuckets(policy);
        const peak = Math.max(...buckets);
        const msg = policy === 'fixed'
          ? '[RETRY STORM] All 1,000 clients slam the recovering server together every 2s (1,000 RPS spike).'
          : policy === 'exp'
          ? '[SYNCHRONIZED] Waiting 1s -> 2s -> 4s -> 8s spaces waves apart, but all 1,000 clients still collide in spikes.'
          : '[DECORRELATED] Exponential Backoff + Full Jitter flattens 1,000 RPS spikes into ~165 RPS smooth load.';

        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn ${policy === 'fixed' ? 'is-active' : ''}" data-rp="fixed">Fixed 2s Retry</button>
              <button type="button" class="lab-btn ${policy === 'exp' ? 'is-active' : ''}" data-rp="exp">Plain Exponential</button>
              <button type="button" class="lab-btn ${policy === 'jitter' ? 'is-active' : ''}" data-rp="jitter">Exp + Full Jitter</button>
              <span style="font-family:var(--font-mono);font-size:12px;color:${peak > 500 ? 'var(--danger)' : 'var(--ok)'};font-weight:700;">Peak Spike: ${peak} RPS</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(16,1fr);gap:4px;align-items:end;height:96px;padding:10px;background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:9px;">
              ${buckets.map((v, i) => `
                <div title="t=${i + 1}s: ${v} RPS" style="height:${Math.max(4, Math.round((v / 1000) * 100))}%;border-radius:3px 3px 0 0;background:${v > 500 ? 'var(--danger)' : v > 0 ? 'var(--ok)' : 'var(--border-subtle)'};transition:height 180ms ease;"></div>
              `).join('')}
            </div>
            <div class="lab-log">${msg}</div>
          </div>
        `;
        mount.querySelectorAll('[data-rp]').forEach((b) => b.addEventListener('click', () => { policy = b.dataset.rp; render(); }));
      }
      render();
    },

    // 15. Social News Feed Hybrid Fan-Out Simulator (#41)
    'lab-fanout'(mount) {
      let author = 'celebrity'; // regular | celebrity
      let strategy = 'push'; // push | pull | hybrid

      function render() {
        const followers = author === 'celebrity' ? 20000000 : 400;
        let writes = 0, readMs = 0, verdict = '';

        if (strategy === 'push') {
          writes = followers;
          readMs = 8;
          verdict = author === 'celebrity'
            ? '[BOTTLENECK] 1 celebrity post triggers 20,000,000 Redis list writes — fan-out queues back up for 15+ minutes.'
            : '[FAST] 400 Redis writes finish in ~20ms; followers read pre-computed timelines in 8ms.';
        } else if (strategy === 'pull') {
          writes = 1;
          readMs = 280;
          verdict = '[SLOW READS] Single O(1) write, but every feed load must merge and rank posts from 500+ accounts live (280ms p99).';
        } else {
          writes = author === 'celebrity' ? 1 : followers;
          readMs = 18;
          verdict = author === 'celebrity'
            ? '[HYBRID] Celebrity skips fan-out (1 write). Readers merge their pre-built feed with followed celebrities at read time (18ms).'
            : '[HYBRID] Regular user fans out cleanly to 400 followers in background; reads remain fast at 18ms.';
        }

        mount.innerHTML = `
          <div class="lab-wrap">
            <div class="lab-controls">
              <button type="button" class="lab-btn ${author === 'regular' ? 'is-active' : ''}" data-fa="regular">Regular User (400 followers)</button>
              <button type="button" class="lab-btn ${author === 'celebrity' ? 'is-active' : ''}" data-fa="celebrity">Celebrity (20M followers)</button>
            </div>
            <div class="lab-controls">
              <button type="button" class="lab-btn ${strategy === 'push' ? 'is-active' : ''}" data-fs="push">Fan-Out on Write</button>
              <button type="button" class="lab-btn ${strategy === 'pull' ? 'is-active' : ''}" data-fs="pull">Fan-Out on Read</button>
              <button type="button" class="lab-btn ${strategy === 'hybrid' ? 'is-active' : ''}" data-fs="hybrid">Hybrid (Push + Pull)</button>
            </div>
            <div class="lab-metrics">
              <div class="lab-metric"><span class="lab-metric-label">Write Ops per Post</span><span class="lab-metric-val ${writes > 100000 ? 'is-danger' : 'is-ok'}">${writes.toLocaleString()}</span></div>
              <div class="lab-metric"><span class="lab-metric-label">Feed Read p99</span><span class="lab-metric-val ${readMs > 100 ? 'is-warn' : 'is-ok'}">${readMs} ms</span></div>
            </div>
            <div class="lab-log">${verdict}</div>
          </div>
        `;
        mount.querySelectorAll('[data-fa]').forEach((b) => b.addEventListener('click', () => { author = b.dataset.fa; render(); }));
        mount.querySelectorAll('[data-fs]').forEach((b) => b.addEventListener('click', () => { strategy = b.dataset.fs; render(); }));
      }
      render();
    }
  };
})();

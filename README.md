# SysShorts — Interactive System Design Course

A zero-build static web app designed to help you learn system design **quickly and deeply** through **43 bite-sized interactive shorts**, **15 live mini-simulators**, **28 custom architecture diagrams**, trade-off matrices, staff-level deep dives, and active-recall quizzes.

## Highlights
- **Shorts Mode:** 60–90 second focused cards (`Incident Hook → Live Lab / Diagram → 3 Mechanics Beats → Trade-Off Matrix → Deep Dive → 1-Tap Quiz`). Navigate with `J`/`K`, `↑`/`↓`, or swipe.
- **15 Interactive Mini-Labs:** Tail latency amplification, Availability nines, CAP/PACELC partition simulator, Back-of-the-envelope estimator, Load balancer router, B-Tree vs LSM-Tree, Consistent hashing ring, Caching strategies, Cache failure modes, Queue vs Kafka stream, Live Token Bucket rate limiter, 5-node Raft quorum, Circuit Breaker state machine, Retry Storm vs Full Jitter, and Hybrid News Feed fan-out.
- **Roadmap Mode:** Full 8-module visual overview with keyword search, filters, and mastery tracking (`localStorage`).
- **Trade-Off Blitz:** Shuffled active-recall quiz mode across all topics, unmastered topics, saved topics, or any single module.

## Run Locally
Open `index.html` directly in your browser, or run any static server:

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080).

## Deploy
Because this is a pure static site with zero build dependencies, you can deploy the folder directly to **GitHub Pages**, **Cloudflare Pages**, **Netlify**, or **Vercel**.

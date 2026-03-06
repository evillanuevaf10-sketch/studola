/**
 * MedPass Load Test Script
 * Tests the most expensive tRPC endpoints under concurrent load.
 * Run: node scripts/load-test.mjs
 * Requires: dev server running at http://localhost:3000
 */
import autocannon from "autocannon";

const BASE = "http://localhost:3000";
const DURATION = 10; // seconds per test
const CONNECTIONS = 20; // concurrent connections

function trpcUrl(path) {
  return `${BASE}/api/trpc/${path}`;
}

function formatResult(name, result) {
  const p50 = result.latency.p50;
  // autocannon uses p97_5 for the 97.5th percentile (closest to p95)
  const p95 = result.latency.p97_5;
  const p99 = result.latency.p99;
  const rps = result.requests.average;
  const errors = result.errors;
  const status = p95 <= 500 ? "✅ PASS" : "⚠️  SLOW";
  console.log(`\n${status} ${name}`);
  console.log(`  Requests/sec: ${rps.toFixed(1)}`);
  console.log(`  Latency p50: ${p50}ms  p97.5: ${p95}ms  p99: ${p99}ms`);
  if (errors > 0) console.log(`  ⚠️  Errors: ${errors}`);
  return { name, p50, p95, p99, rps, errors, pass: p95 <= 500 };
}

async function runTest(name, opts) {
  return new Promise((resolve) => {
    const instance = autocannon({ duration: DURATION, connections: CONNECTIONS, ...opts }, (err, result) => {
      if (err) {
        console.error(`Error in ${name}:`, err);
        resolve({ name, pass: false, error: err.message });
        return;
      }
      resolve(formatResult(name, result));
    });
    autocannon.track(instance, { renderProgressBar: false });
  });
}

async function main() {
  console.log("=== MedPass Load Test ===");
  console.log(`Connections: ${CONNECTIONS}, Duration: ${DURATION}s per test\n`);

  const results = [];

  // 1. Health check / server root
  results.push(await runTest("GET /", {
    url: BASE,
    method: "GET",
  }));

  // 2. practiceExams.listExams (public, reads JSON files)
  results.push(await runTest("practiceExams.listExams", {
    url: trpcUrl("practiceExams.listExams"),
    method: "GET",
  }));

  // 3. onboarding.getDiagnosticQuestions (public, reads JSON file)
  results.push(await runTest("onboarding.getDiagnosticQuestions", {
    url: trpcUrl("onboarding.getDiagnosticQuestions"),
    method: "GET",
  }));

  // 4. practiceExams.getExamData (public, reads large JSON)
  results.push(await runTest("practiceExams.getExamData (exam_1)", {
    url: trpcUrl("practiceExams.getExamData?input=%7B%22examId%22%3A%22exam_1%22%7D"),
    method: "GET",
  }));

  // 5. exams.list (DB query)
  results.push(await runTest("exams.list (DB)", {
    url: trpcUrl("exams.list"),
    method: "GET",
  }));

  // 6. gamification.leaderboard (DB aggregation)
  results.push(await runTest("gamification.leaderboard (DB)", {
    url: trpcUrl("gamification.leaderboard"),
    method: "GET",
  }));

  // 7. xpShop.getItems (DB query)
  results.push(await runTest("xpShop.getItems (DB)", {
    url: trpcUrl("xpShop.getItems"),
    method: "GET",
  }));

  // Summary
  console.log("\n=== Summary ===");
  const passing = results.filter(r => r.pass).length;
  const total = results.length;
  console.log(`${passing}/${total} endpoints passed (p95 ≤ 500ms)`);
  
  const slowest = results.sort((a, b) => (b.p95 || 0) - (a.p95 || 0))[0];
  if (slowest && !slowest.pass) {
    console.log(`\nSlowest: ${slowest.name} (p95: ${slowest.p95}ms)`);
    console.log("Consider: caching, DB indexes, or response compression");
  }

  process.exit(passing === total ? 0 : 1);
}

main().catch(console.error);

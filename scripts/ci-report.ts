export function tapSummary(text: string) {
  const count = (name: string) => {
    const matches = [...text.matchAll(new RegExp(`^# ${name} (\\d+)\\r?$`, "gm"))];
    if (!matches.length) throw new Error(`Missing TAP ${name} summary`);
    return Number(matches[matches.length - 1][1]);
  };
  const summary = { tests: count("tests"), passed: count("pass"), failed: count("fail"), skipped: count("skipped"), cancelled: count("cancelled") };
  if (!summary.tests || summary.passed !== summary.tests || summary.failed || summary.skipped || summary.cancelled)
    throw new Error("Unit suite did not execute and pass every test");
  return summary;
}
export function browserSummary(value: unknown) {
  const stats = (value as { stats?: Record<string, unknown> })?.stats;
  if (!stats || !["expected", "unexpected", "flaky", "skipped"].every(key => Number.isInteger(stats[key]) && Number(stats[key]) >= 0))
    throw new Error("Missing or invalid browser summary");
  const summary = { passed: Number(stats.expected), failed: Number(stats.unexpected), flaky: Number(stats.flaky), skipped: Number(stats.skipped) };
  if (!summary.passed || summary.failed || summary.flaky || summary.skipped) throw new Error("Browser suite did not execute and pass every test");
  return summary;
}
export function requireColdAdapter(passed: boolean, elapsedMs: number) {
  if (!passed || !Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > 15000)
    throw new Error("Cold adapter protocol check failed or exceeded the 15-second flow budget");
}

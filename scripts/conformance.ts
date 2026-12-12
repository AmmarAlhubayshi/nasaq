import { verifyRegisteredAdapters } from "../src/server/conformance.ts";
const report = await verifyRegisteredAdapters();
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exitCode = 1;

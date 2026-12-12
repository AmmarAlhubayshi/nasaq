// Trusted worker. Never dynamically imports a user-selected package or file.
let data = '';
for await (const chunk of process.stdin) {
  data += chunk.toString('utf8');
  if (Buffer.byteLength(data) > 65_536) process.exit(1);
}
try {
  const input = JSON.parse(data);
  const id = process.argv[2];
  let output;
  if (id === 'receipt') output = { customer: input.customer, total: input.total, approved: input.approved, message: input.approved ? `تم تجهيز طلب ${input.customer}` : `طلب ${input.customer} يحتاج مراجعة` };
  else if (id === 'adjust') output = { value: input.value + 10 };
  else throw new Error('Unknown component');
  process.stdout.write(JSON.stringify(output));
} catch { process.stderr.write('Invalid worker request'); process.exitCode = 1; }

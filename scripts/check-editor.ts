import { spawn } from "node:child_process";
import { createMessageConnection, StreamMessageReader, StreamMessageWriter } from "vscode-jsonrpc/node";
const child = spawn(process.execPath, ["extensions/vscode/dist/server.cjs", "--stdio"], { stdio: "pipe", windowsHide: true });
const connection = createMessageConnection(new StreamMessageReader(child.stdout), new StreamMessageWriter(child.stdin));
const timer = setTimeout(() => { connection.dispose(); child.kill(); process.exitCode = 1; }, 15000);
let failed = false;
child.on("error", () => { failed = true; });
connection.listen();
try {
  const response = await connection.sendRequest<{ serverInfo: { name: string } }>("initialize", { processId: null, capabilities: {} });
  if (response.serverInfo.name !== "nasaq-local") throw new Error("Unexpected editor artifact");
  await connection.sendRequest("shutdown");
  const exit = new Promise<number | null>(resolve => child.once("exit", resolve));
  await connection.sendNotification("exit");
  if (await exit !== 0 || failed) throw new Error("Editor artifact did not exit cleanly");
  console.log(JSON.stringify({ passed: true, protocolChecks: 3, externalEditorSession: "not-performed" }));
} finally { clearTimeout(timer); connection.dispose(); child.kill(); }

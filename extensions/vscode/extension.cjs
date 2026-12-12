const path = require("node:path");
const { LanguageClient, TransportKind } = require("vscode-languageclient/node");
let client;
exports.activate = async context => {
  const server = { module: path.join(context.extensionPath, "dist", "server.cjs"), transport: TransportKind.stdio };
  client = new LanguageClient("nasaq-local", "Nasaq Local", server, {
    documentSelector: [{ scheme: "file", language: "nasaq" }, { scheme: "untitled", language: "nasaq" }],
  });
  context.subscriptions.push(client);
  let timer;
  try {
    await Promise.race([client.start(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Nasaq language server initialization timed out")), 15000); })]);
  } catch (error) { await client.dispose(); throw error; }
  finally { clearTimeout(timer); }
};
exports.deactivate = () => client?.stop();

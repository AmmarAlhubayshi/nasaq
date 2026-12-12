import { startLanguageServer } from "./server.ts";
// The official language client adds its parent process ID alongside the stdio flag.
if (process.argv.slice(2).some(option => option !== "--stdio" && !/^--clientProcessId=[1-9][0-9]{0,9}$/.test(option))) {
  process.stderr.write("Nasaq language server supports stdio only\n"); process.exitCode = 1;
} else startLanguageServer();

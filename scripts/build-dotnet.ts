import { spawnSync } from "node:child_process";
const result = spawnSync(
  "dotnet",
  [
    "build",
    "components/csharp/NasaqBridge.csproj",
    "-c",
    "Release",
    "-o",
    "native-build/csharp",
    "--nologo",
  ],
  {
    cwd: process.cwd(),
    stdio: "inherit",
    windowsHide: true,
    timeout: 120_000,
    env: {
      ...process.env,
      DOTNET_CLI_TELEMETRY_OPTOUT: "1",
      DOTNET_SKIP_FIRST_TIME_EXPERIENCE: "1",
    },
  },
);
if (result.error)
  console.error("Install .NET 9 SDK before building the bundled C# adapter.");
process.exitCode = result.status ?? 1;

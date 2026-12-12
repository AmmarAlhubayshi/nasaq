import { createAnalysisProcessor, type AnalysisRequest, type AnalysisResponse } from "../editor/analysis.ts";
const endpoint = self as unknown as { onmessage: (event: MessageEvent<AnalysisRequest>) => void; postMessage(response: AnalysisResponse): void };
const processSource = createAnalysisProcessor();
endpoint.onmessage = event => {
  try { endpoint.postMessage(processSource(event.data)); }
  catch { endpoint.postMessage({ version: event.data?.version ?? 0, registry: event.data?.registry ?? "", failed: true }); }
};

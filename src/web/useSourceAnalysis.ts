import { useEffect, useRef, useState } from "react";
import { AnalysisClient } from "../editor/analysis-client.ts";
import { REGISTRY_REVISION, type SourceSnapshot } from "../editor/analysis.ts";
export function useSourceAnalysis(source: string) {
  const client = useRef<AnalysisClient | null>(null);
  const [epoch, retry] = useState(0);
  const [record, setRecord] = useState<{ source: string; registry: string; snapshot: SourceSnapshot } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const fail = () => { setRecord(null); setFailed(true); };
    let worker: Worker;
    try { worker = new Worker(new URL("./analysis.worker.ts", import.meta.url), { type: "module" }); }
    catch { fail(); return; }
    const service = new AnalysisClient(worker, (text, snapshot) => { setRecord({ source: text, registry: REGISTRY_REVISION, snapshot }); setFailed(false); }, fail);
    client.current = service;
    worker.onmessage = event => service.receive(event.data);
    worker.onerror = event => { event.preventDefault(); service.fail(); };
    worker.onmessageerror = () => service.fail();
    return () => { service.close(); if (client.current === service) client.current = null; };
  }, [epoch, REGISTRY_REVISION]);
  useEffect(() => {
    if (!client.current?.request(source)) setFailed(true);
  }, [source, epoch, REGISTRY_REVISION]);
  return { snapshot: !failed && record?.source === source && record.registry === REGISTRY_REVISION ? record.snapshot : null, failed, retry: () => { setFailed(false); setRecord(null); retry(value => value + 1); } };
}

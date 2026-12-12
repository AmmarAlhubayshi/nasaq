import { REGISTRY_REVISION, type AnalysisRequest, type AnalysisResponse, type SourceSnapshot } from "./analysis.ts";
interface Port { postMessage(request: AnalysisRequest): void; terminate(): void }
/** At most one active and one latest queued document. Old results never reach the UI. */
export class AnalysisClient {
  private version = 0;
  private active: { version: number; source: string } | null = null;
  private pending: { version: number; source: string } | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;
  constructor(private port: Port, private result: (source: string, snapshot: SourceSnapshot) => void, private failure: () => void) {}
  request(source: string) {
    if (this.closed) return false;
    this.pending = { source, version: ++this.version };
    this.dispatch();
    return true;
  }
  private dispatch() {
    if (this.active || !this.pending || this.closed) return;
    this.active = this.pending;
    this.pending = null;
    this.timer = setTimeout(() => this.fail(), 5000);
    try { this.port.postMessage({ version: this.active.version, source: this.active.source.slice(0, 32769), registry: REGISTRY_REVISION }); }
    catch { this.fail(); }
  }
  receive(message: AnalysisResponse) {
    if (this.closed || !this.active || message?.version !== this.active.version || message.registry !== REGISTRY_REVISION) return;
    clearTimeout(this.timer);
    const active = this.active;
    this.active = null;
    if (message.failed || !message.snapshot || !Array.isArray(message.snapshot.symbols) || !(message.snapshot.types instanceof Map)) { this.fail(); return; }
    if (active.version === this.version) this.result(active.source, message.snapshot);
    this.dispatch();
  }
  fail() {
    if (this.closed) return;
    this.close();
    this.failure();
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    this.active = this.pending = null;
    this.port.terminate();
  }
}

import {parentPort,workerData} from 'node:worker_threads';
try {
 const {instance}=await WebAssembly.instantiate(workerData.bytes,{});
 const method=instance.exports[workerData.method];
 if(typeof method !== 'function') throw new Error('Missing numeric export');
 const value=method(workerData.value);
 if(typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value)>1e9) throw new Error('Invalid numeric output');
 parentPort.postMessage({value});
} catch {parentPort.postMessage({error:'WASM execution or contract failure'});}

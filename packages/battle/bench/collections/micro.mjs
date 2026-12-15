import { cpus } from "node:os";
import { performance } from "node:perf_hooks";
import { parseArgs } from "node:util";
import { candidates as orderedCandidates } from "./candidates/ordered.mjs";
import { smallArrayCandidate } from "./candidates/small-array.mjs";

const candidates = [...orderedCandidates, smallArrayCandidate];

const workloads = ["dense", "sparse", "churn"];
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function initialize(candidate, size) {
    const keys = Array.from({ length: size }, (_, serial) => ({ id: serial, serial }));
    let store = candidate.create();
    for (const key of keys) store = store.set(key, { revision: key.serial });
    return { store, keys };
}

function checksum(store) {
    let value = 0;
    for (const [key, item] of store.entries()) {
        value = (Math.imul(value, 31) + key.serial + item.revision) >>> 0;
    }
    return value;
}

function scanValues(store, passes) {
    let sum = 0;
    for (let i = 0; i < passes; i++) for (const item of store.values()) sum += item.revision;
    return sum;
}

// Read/scan a stable State independently of writing. Random probes include
// misses (10%); values() is measured rather than imposing entry allocation on
// the native Map. Probe generation and the initial inserts are not timed.
function readScan(candidate, size, repeats) {
    const { store, keys } = initialize(candidate, size);
    const missing = { id: -1 };
    let seed = 7;
    const probes = Array.from({ length: 200_000 }, (_, i) => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return i % 10 === 0 ? missing : keys[seed % size];
    });
    const passes = Math.max(1, Math.ceil(200_000 / size));
    const read = () => {
        let sum = 0;
        for (const key of probes) sum += store.get(key)?.revision ?? 0;
        return sum;
    };
    const scan = () => scanValues(store, passes);
    const readExpected = read();
    const scanExpected = scan();
    const reads = [];
    const scans = [];
    for (let i = 0; i < repeats; i++) {
        global.gc();
        let started = performance.now();
        const readResult = read();
        reads.push(((performance.now() - started) * 1e6) / probes.length);
        started = performance.now();
        const scanResult = scan();
        scans.push(((performance.now() - started) * 1e6) / (passes * size));
        if (readResult !== readExpected || scanResult !== scanExpected)
            throw new Error("unstable read/scan");
    }
    return {
        readNs: median(reads),
        scanNsPerValue: median(scans),
        readChecksum: readExpected,
        scanChecksum: scanExpected,
    };
}

function writeRun(candidate, size, workload, ticks, historySize, measure = true) {
    let { store, keys } = initialize(candidate, size);
    let serial = size;
    const count = workload === "dense" ? size : Math.max(1, Math.ceil(size / 10));
    const history = new Array(Math.min(ticks + 1, historySize));
    if (history.length > 0) history[0] = store;
    const samples = new Float64Array(ticks);
    if (measure) global.gc();
    const before = measure ? process.memoryUsage().heapUsed : 0;
    for (let tick = 0; tick < ticks; tick++) {
        const start = measure ? performance.now() : 0;
        for (let i = 0; i < count; i++) {
            const slot = (tick * count + i) % size;
            let key = keys[slot];
            if (workload === "churn") {
                store = store.delete(key);
                // Both deletion/reinsertion of an existing identity and new
                // identities, including equal public ids, occur under churn.
                if ((tick + i) % 2 !== 0) {
                    key = { id: key.id, serial: serial++ };
                    keys[slot] = key;
                }
            }
            store = store.set(key, { revision: (tick + 1) * size + i });
        }
        if (history.length > 0) history[(tick + 1) % history.length] = store;
        if (measure) samples[tick] = performance.now() - start;
    }
    if (!measure) return null;
    global.gc();
    const retained = process.memoryUsage().heapUsed - before;
    // Read the retained versions after GC, so the heap measurement observes
    // their actual lifetime and not a locally dead history variable.
    const retainedCount = history.reduce((sum, version) => sum + version.size, 0);
    if (store.size !== size || retainedCount !== history.length * size)
        throw new Error("size changed");
    const sorted = [...samples].sort((a, b) => a - b);
    // Churn leaves holes in registration slots. Check the current iteration
    // cost too, rather than only the initial densely populated structure.
    let postChurn = null;
    if (workload === "churn") {
        const passes = Math.ceil(200_000 / size);
        const expected = scanValues(store, passes);
        const start = performance.now();
        const sum = scanValues(store, passes);
        const nsPerValue = ((performance.now() - start) * 1e6) / (passes * size);
        if (sum !== expected) throw new Error("unstable post-churn scan");
        postChurn = { nsPerValue, checksum: sum };
    }
    return {
        meanMs: samples.reduce((sum, t) => sum + t, 0) / ticks,
        p95Ms: sorted[Math.ceil(ticks * 0.95) - 1],
        heapDeltaBytes: retained,
        checksum: checksum(store),
        retainedSnapshots: history.length,
        postChurn,
    };
}

function measureWrites(candidate, size, workload, ticks, history, repeats) {
    writeRun(candidate, size, workload, Math.min(12, ticks), history, false);
    const runs = Array.from({ length: repeats }, () =>
        writeRun(candidate, size, workload, ticks, history),
    );
    if (runs.some((r) => r.checksum !== runs[0].checksum))
        throw new Error("unstable write workload");
    return {
        workload,
        history,
        medianMs: median(runs.map((r) => r.meanMs)),
        medianP95Ms: median(runs.map((r) => r.p95Ms)),
        medianHeapDeltaBytes: median(runs.map((r) => r.heapDeltaBytes)),
        checksum: runs[0].checksum,
        retainedSnapshots: runs[0].retainedSnapshots,
        ...(workload === "churn"
            ? {
                  postChurnScanNs: median(runs.map((r) => r.postChurn.nsPerValue)),
                  postChurnChecksum: runs[0].postChurn.checksum,
              }
            : {}),
    };
}

function ints(text, minimum) {
    const tokens = text.split(",");
    if (
        tokens.some(
            (s) => !/^\d+$/.test(s) || !Number.isSafeInteger(Number(s)) || Number(s) < minimum,
        )
    ) {
        throw new Error(`expected comma-separated integers >= ${minimum}, got ${text}`);
    }
    return tokens.map(Number);
}

function selected(text, choices) {
    if (text === "all") return choices;
    return text.split(",").map((id) => {
        const item = choices.find((x) => (typeof x === "string" ? x : x.id) === id);
        if (item === undefined) throw new Error(`unknown option ${id}`);
        return item;
    });
}

function main() {
    const { values } = parseArgs({
        options: {
            sizes: { type: "string", default: "4,30,100,300,600,1000" },
            ticks: { type: "string", default: "60" },
            repeats: { type: "string", default: "3" },
            history: { type: "string", default: "0,120" },
            candidates: { type: "string", default: "all" },
            workloads: { type: "string", default: "all" },
            json: { type: "boolean" },
            list: { type: "boolean" },
        },
    });
    if (values.list) {
        console.log(candidates.map(({ id }) => id).join("\n"));
        return;
    }
    if (typeof global.gc !== "function") throw new Error("Run Node with --expose-gc");
    const sizes = ints(values.sizes, 1);
    const histories = ints(values.history, 0);
    const [ticks] = ints(values.ticks, 1);
    const [repeats] = ints(values.repeats, 1);
    const chosen = selected(values.candidates, candidates);
    const activeWorkloads = selected(values.workloads, workloads);
    const results = [];
    const checksums = new Map();
    const verify = (key, value) => {
        if (checksums.has(key) && checksums.get(key) !== value)
            throw new Error(`candidate mismatch: ${key}`);
        checksums.set(key, value);
    };
    for (const size of sizes) {
        for (const candidate of chosen) {
            const read = readScan(candidate, size, repeats);
            verify(`${size}/read`, read.readChecksum);
            verify(`${size}/scan`, read.scanChecksum);
            const writes = [];
            for (const workload of activeWorkloads) {
                for (const history of histories) {
                    const result = measureWrites(
                        candidate,
                        size,
                        workload,
                        ticks,
                        history,
                        repeats,
                    );
                    verify(`${size}/${workload}`, result.checksum);
                    if (workload === "churn")
                        verify(`${size}/post-churn`, result.postChurnChecksum);
                    writes.push(result);
                }
            }
            results.push({ candidate: candidate.id, size, ...read, writes });
            if (!values.json) {
                console.log(
                    `${candidate.id} n=${size}: get ${read.readNs.toFixed(1)} ns, scan ${read.scanNsPerValue.toFixed(1)} ns/value`,
                );
                for (const r of writes) {
                    console.log(
                        `  ${r.workload}, history ${r.history}: ${r.medianMs.toFixed(4)} ms/tick, P95 ${r.medianP95Ms.toFixed(4)}, heap Δ ${(r.medianHeapDeltaBytes / 1048576).toFixed(3)} MiB${r.postChurnScanNs === undefined ? "" : `, post-churn scan ${r.postChurnScanNs.toFixed(1)} ns/value`}`,
                    );
                }
            }
        }
    }
    if (values.json)
        console.log(
            JSON.stringify(
                {
                    node: process.version,
                    cpu: cpus()[0]?.model,
                    sizes,
                    ticks,
                    repeats,
                    histories,
                    results,
                },
                null,
                2,
            ),
        );
}

main();

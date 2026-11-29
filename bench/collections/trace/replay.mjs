import { createReadStream } from "node:fs";
import { cpus } from "node:os";
import { performance } from "node:perf_hooks";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { createGunzip } from "node:zlib";
import { candidates } from "../candidates/ordered.mjs";
import { smallArrayCandidate } from "../candidates/small-array.mjs";

const replayCandidates = [...candidates, smallArrayCandidate];

const opcodes = ["CREATE", "CLONE", "GET", "HAS", "SIZE", "SET", "DELETE", "OPEN", "NEXT", "BREAK"];
const [CREATE, CLONE, GET, HAS, SIZE, SET, DELETE, OPEN, NEXT, BREAK] = opcodes.map(
    (_, index) => index,
);
const iterationKinds = ["keys", "values", "entries"];
const STRIDE = 6;
const CHUNK = 65536;
const mix = (hash, token) => (Math.imul(hash, 31) + token) >>> 0;

// Compact replay tape: one fixed-width record per observed operation or NEXT
// run, no per-record JS objects retained. Global trace IDs are mapped to dense
// per-kind version/iterator IDs without changing recorded dependencies.
class Tape {
    chunks = [];
    length = 0;
    start = null;
    versionIds = new Map();
    iteratorIds = new Map();
    versionLast = [];
    iteratorLast = [];
    iteratorVersion = [];
    stats = { setup: {}, measured: {} };

    constructor(kind) {
        this.kind = kind;
    }

    add(code, a = 0, b = 0, c = 0, d = 0, e = 0) {
        const offset = (this.length % CHUNK) * STRIDE;
        if (!offset) this.chunks.push(new Uint32Array(CHUNK * STRIDE));
        const chunk = this.chunks.at(-1);
        chunk[offset] = code;
        chunk[offset + 1] = a;
        chunk[offset + 2] = b;
        chunk[offset + 3] = c;
        chunk[offset + 4] = d;
        chunk[offset + 5] = e;
        const stats = this.start === null ? this.stats.setup : this.stats.measured;
        const name = opcodes[code];
        stats[name] = (stats[name] ?? 0) + 1;
        if (code === NEXT) {
            stats.yielded = (stats.yielded ?? 0) + c;
            stats.nextCalls = (stats.nextCalls ?? 0) + c + d;
        }
        this.length++;
    }

    version(id) {
        const local = this.versionIds.get(id);
        if (local === undefined) throw new Error(`${this.kind}: unknown version ${id}`);
        this.versionLast[local] = this.length;
        return local;
    }

    newVersion(id) {
        if (this.versionIds.has(id)) throw new Error(`${this.kind}: duplicate version ${id}`);
        const local = this.versionLast.length;
        this.versionIds.set(id, local);
        this.versionLast.push(this.length);
        return local;
    }

    newIterator(id, version) {
        if (this.iteratorIds.has(id)) throw new Error(`${this.kind}: duplicate iterator ${id}`);
        const local = this.iteratorLast.length;
        this.iteratorIds.set(id, local);
        this.iteratorLast.push(this.length);
        this.iteratorVersion.push(version);
        return local;
    }

    iterator(id) {
        const local = this.iteratorIds.get(id);
        if (local === undefined) throw new Error(`${this.kind}: unknown iterator ${id}`);
        this.iteratorLast[local] = this.length;
        // The version remains observable through the open iterator even if no
        // other operation takes its ID. This also detects a mutable draft being
        // reused while its previous version is still observable.
        this.versionLast[this.iteratorVersion[local]] = this.length;
        return local;
    }

    finish() {
        this.versionIds = null;
        this.iteratorIds = null;
        this.iteratorVersion = null;
        this.versionLast = Uint32Array.from(this.versionLast);
        this.iteratorLast = Uint32Array.from(this.iteratorLast);
    }
}

function registerRow(tape, row, noteToken) {
    const [name, , a, b, c, d, e] = row;
    switch (name) {
        case "CREATE":
            tape.add(CREATE, tape.newVersion(a), b);
            break;
        case "CLONE":
            tape.add(CLONE, tape.version(a), tape.newVersion(b), c);
            break;
        case "GET":
            noteToken(b);
            noteToken(c);
            tape.add(GET, tape.version(a), b, c);
            break;
        case "HAS":
            noteToken(b);
            tape.add(HAS, tape.version(a), b, +c);
            break;
        case "SIZE":
            tape.add(SIZE, tape.version(a), b);
            break;
        case "SET": {
            const from = tape.version(a);
            const to = a === b ? from : tape.newVersion(b);
            noteToken(c);
            noteToken(d);
            if (e !== "store" && e !== "draft") throw new Error(`unknown write mode ${e}`);
            tape.add(SET, from, to, c, d, +(e === "draft"));
            break;
        }
        case "DELETE": {
            const from = tape.version(a);
            const to = a === b ? from : tape.newVersion(b);
            noteToken(c);
            if (d !== "store" && d !== "draft") throw new Error(`unknown write mode ${d}`);
            tape.add(DELETE, from, to, c, 0, +(d === "draft"));
            break;
        }
        case "OPEN": {
            const version = tape.version(a);
            const mode = iterationKinds.indexOf(c);
            if (mode < 0) throw new Error(`unknown iteration kind ${c}`);
            tape.add(OPEN, version, tape.newIterator(b, version), mode, d);
            break;
        }
        case "NEXT": {
            const iterator = tape.iterator(a);
            tape.add(NEXT, tape.iteratorVersion[iterator], iterator, b, +c, d);
            break;
        }
        case "BREAK": {
            const iterator = tape.iterator(a);
            tape.add(BREAK, tape.iteratorVersion[iterator], iterator);
            break;
        }
        default:
            throw new Error(`unknown trace row ${name}`);
    }
}

export async function readTrace(path, selection = "all") {
    const selected =
        selection === "all"
            ? null
            : new Set(selection.split(",").map((kind) => kind.toLowerCase()));
    const tapes = new Map();
    const tokens = [];
    const primitiveTokens = new Map();
    let started = false;
    let setupTick = null;
    let finalTick = null;
    let tickCount = 0;
    const noteToken = (id) => {
        if (id !== 0 && tokens[id] === undefined) tokens[id] = { token: id };
    };
    const input = createReadStream(path);
    const stream = path.endsWith(".gz") ? input.pipe(createGunzip()) : input;
    const lines = createInterface({ input: stream, crlfDelay: Infinity });
    let lineNumber = 0;
    for await (const line of lines) {
        lineNumber++;
        if (!line) continue;
        try {
            const row = JSON.parse(line);
            if (!Array.isArray(row)) throw new Error("expected a trace record array");
            const [name, kind] = row;
            if (name === "START") {
                if (started) throw new Error("duplicate START");
                started = true;
                setupTick = kind;
                for (const tape of tapes.values()) tape.start = tape.length;
                continue;
            }
            if (name === "TICK") {
                finalTick = kind;
                tickCount++;
                continue;
            }
            if (name === "KEY") {
                const primitive = row[2];
                tokens[kind] = primitive;
                primitiveTokens.set(primitive, kind);
                continue;
            }
            if (!opcodes.includes(name)) throw new Error(`unknown opcode ${name}`);
            if (selected !== null && !selected.has(kind.toLowerCase())) continue;
            let tape = tapes.get(kind);
            if (tape === undefined) {
                tape = new Tape(kind);
                if (started) tape.start = 0;
                tapes.set(kind, tape);
            }
            registerRow(tape, row, noteToken);
        } catch (error) {
            throw new Error(`trace line ${lineNumber}: ${error.message}`, { cause: error });
        }
    }
    if (!started) throw new Error("trace has no START record");
    if (!tapes.size)
        throw new Error("trace contains no operations for the requested collection kind");
    if (selected !== null) {
        for (const kind of tapes.keys()) selected.delete(kind.toLowerCase());
        if (selected.size) throw new Error(`trace does not contain: ${[...selected].join(", ")}`);
    }
    for (const tape of tapes.values()) tape.finish();
    return { tapes, tokens, primitiveTokens, setupTick, finalTick, tickCount };
}

function runTape(tape, trace, candidate, verify) {
    const native = candidate.id === "copy-map";
    const versions = new Array(tape.versionLast.length);
    const iterators = new Array(tape.iteratorLast.length);
    const kinds = new Uint8Array(tape.iteratorLast.length);
    const { tokens, primitiveTokens } = trace;
    let sink = 0;
    const tokenOf = (value) =>
        value === undefined
            ? 0
            : value !== null && typeof value === "object"
              ? value.token
              : primitiveTokens.get(value);

    function check(condition, pc, what) {
        if (!condition) throw new Error(`${candidate.id}/${tape.kind} operation ${pc}: ${what}`);
    }

    function execute(begin, end) {
        // Reuse the same replay bookkeeping for all candidates. Only the
        // collection/storage strategy changes.
        for (let pc = begin; pc < end; pc++) {
            const chunk = tape.chunks[Math.floor(pc / CHUNK)];
            const offset = (pc % CHUNK) * STRIDE;
            const code = chunk[offset];
            const a = chunk[offset + 1];
            const b = chunk[offset + 2];
            const c = chunk[offset + 3];
            const d = chunk[offset + 4];
            const e = chunk[offset + 5];
            const version = versions[a];
            let target = a;
            switch (code) {
                case CREATE:
                    versions[a] = native ? new Map() : candidate.create();
                    if (verify) check(b === 0, pc, "CREATE must be empty");
                    break;
                case CLONE:
                    versions[b] = native ? new Map(version) : version;
                    target = b;
                    if (verify) check(version.size === c, pc, "CLONE source size mismatch");
                    break;
                case GET: {
                    const result = version.get(tokens[b]);
                    if (verify) check(result === tokens[c], pc, "GET result mismatch");
                    sink += +(result !== undefined);
                    break;
                }
                case HAS: {
                    const result = version.has(tokens[b]);
                    if (verify) check(result === !!c, pc, "HAS result mismatch");
                    sink += +result;
                    break;
                }
                case SIZE: {
                    const result = version.size;
                    if (verify) check(result === b, pc, "SIZE result mismatch");
                    sink += result;
                    break;
                }
                case SET: {
                    const key = tokens[c];
                    const value = tokens[d];
                    if (verify && e && a !== b) {
                        check(
                            tape.versionLast[a] === pc,
                            pc,
                            "mutated draft's previous version remains observable",
                        );
                    }
                    let next;
                    if (native) {
                        if (e) next = version.set(key, value);
                        else {
                            const previous = version.has(key) ? version.get(key) : undefined;
                            next = Object.is(previous, value)
                                ? version
                                : new Map(version).set(key, value);
                        }
                    } else next = version.set(key, value);
                    if (verify) {
                        check(next.get(key) === value, pc, "SET result mismatch");
                        if (!native || !e)
                            check(
                                (next === version) === (a === b),
                                pc,
                                "SET version identity mismatch",
                            );
                    }
                    versions[b] = next;
                    target = b;
                    break;
                }
                case DELETE: {
                    const key = tokens[c];
                    if (verify && e && a !== b) {
                        check(
                            tape.versionLast[a] === pc,
                            pc,
                            "mutated draft's previous version remains observable",
                        );
                    }
                    let next;
                    if (native) {
                        next = e || !version.has(key) ? version : new Map(version);
                        if (e || next !== version) next.delete(key);
                    } else next = version.delete(key);
                    if (verify) {
                        check(!next.has(key), pc, "DELETE result mismatch");
                        if (!native || !e)
                            check(
                                (next === version) === (a === b),
                                pc,
                                "DELETE version identity mismatch",
                            );
                    }
                    versions[b] = next;
                    target = b;
                    break;
                }
                case OPEN:
                    if (verify) check(version.size === d, pc, "OPEN size mismatch");
                    iterators[b] = version[iterationKinds[c]]();
                    kinds[b] = c;
                    if (tape.iteratorLast[b] === pc) iterators[b] = undefined;
                    break;
                case NEXT: {
                    const iterator = iterators[b];
                    if (verify) {
                        let hash = 0;
                        for (let i = 0; i < c; i++) {
                            const result = iterator.next();
                            check(!result.done, pc, "iterator ended before recorded consumption");
                            if (kinds[b] === 2) {
                                hash = mix(
                                    mix(hash, tokenOf(result.value[0])),
                                    tokenOf(result.value[1]),
                                );
                            } else hash = mix(hash, tokenOf(result.value));
                        }
                        check(hash === e, pc, "iterator yielded values/order mismatch");
                        if (d)
                            check(!!iterator.next().done, pc, "iterator did not end when recorded");
                    } else {
                        for (let i = 0; i < c + d; i++) sink += +!iterator.next().done;
                    }
                    if (tape.iteratorLast[b] === pc) iterators[b] = undefined;
                    break;
                }
                case BREAK:
                    // Native Map iterators can be resumed after an early break.
                    // Close candidate generators only after their final observed
                    // use, so a later NEXT sees the same continuation.
                    if (tape.iteratorLast[b] === pc) {
                        iterators[b].return?.();
                        iterators[b] = undefined;
                    }
                    break;
            }
            if (tape.versionLast[a] === pc) versions[a] = undefined;
            if (target !== a && tape.versionLast[target] === pc) versions[target] = undefined;
        }
    }

    execute(0, tape.start);
    const started = performance.now();
    execute(tape.start, tape.length);
    return { elapsed: performance.now() - started, sink };
}

export function replayTape(tape, trace, candidate, repeats = 3) {
    // Full untimed verification also warms up the paths. Any difference is an
    // error, not a faster (but wrong) replay result.
    runTape(tape, trace, candidate, true);
    const times = [];
    let sink;
    for (let i = 0; i < repeats; i++) {
        global.gc?.();
        const result = runTape(tape, trace, candidate, false);
        if (sink !== undefined && sink !== result.sink)
            throw new Error("inconsistent measured replay");
        sink = result.sink;
        times.push(result.elapsed);
    }
    const sorted = times.slice().sort((a, b) => a - b);
    return {
        candidate: candidate.id,
        medianMs: sorted[Math.floor(sorted.length / 2)],
        minMs: sorted[0],
        runs: times,
        verified: true,
    };
}

async function main() {
    const { values } = parseArgs({
        options: {
            trace: { type: "string" },
            kind: { type: "string", default: "all" },
            candidates: { type: "string", default: "all" },
            repeats: { type: "string", default: "3" },
            json: { type: "boolean" },
        },
    });
    if (!values.trace) throw new Error("--trace <trace.jsonl> is required");
    const repeats = Number(values.repeats);
    if (!Number.isSafeInteger(repeats) || repeats <= 0)
        throw new Error("--repeats must be a positive integer");
    const ids =
        values.candidates === "all"
            ? replayCandidates.map(({ id }) => id)
            : values.candidates.split(",");
    const chosen = ids.map((id) => {
        const candidate = replayCandidates.find((candidate) => candidate.id === id);
        if (!candidate) throw new Error(`unknown candidate ${id}`);
        return candidate;
    });
    const trace = await readTrace(values.trace, values.kind);
    const results = [];
    for (const tape of trace.tapes.values()) {
        if (!values.json)
            console.log(
                `${tape.kind}: ${tape.length - tape.start} measured rows (${tape.stats.measured.yielded ?? 0} iteration values)`,
            );
        const timings = [];
        for (const candidate of chosen) {
            const result = replayTape(tape, trace, candidate, repeats);
            timings.push(result);
            if (!values.json)
                console.log(
                    `  ${candidate.id.padEnd(19)} ${result.medianMs.toFixed(3)} ms (min ${result.minMs.toFixed(3)}, verified)`,
                );
        }
        results.push({
            kind: tape.kind,
            rows: tape.length,
            versions: tape.versionLast.length,
            iterators: tape.iteratorLast.length,
            distribution: tape.stats,
            timings,
        });
    }
    if (values.json)
        console.log(
            JSON.stringify(
                {
                    trace: values.trace,
                    node: process.version,
                    cpu: cpus()[0]?.model,
                    setupTick: trace.setupTick,
                    finalTick: trace.finalTick,
                    tickCount: trace.tickCount,
                    repeats,
                    results,
                },
                null,
                2,
            ),
        );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
}

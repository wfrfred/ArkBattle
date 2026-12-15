import { closeSync, openSync, writeSync } from "node:fs";

const hashToken = (hash, token) => (Math.imul(hash, 31) + token) >>> 0;

function newStats() {
    return {
        operations: {
            create: 0,
            clone: 0,
            get: 0,
            has: 0,
            size: 0,
            set: 0,
            delete: 0,
            open: 0,
        },
        priorVersionReads: 0,
        priorVersionWrites: 0,
        changedWrites: 0,
        unchangedWrites: 0,
        additions: 0,
        replacements: 0,
        removals: 0,
        sizeSamples: 0,
        sizeTotal: 0,
        maxSize: 0,
        iteration: {
            offered: 0,
            consumed: 0,
            nextCalls: 0,
            completed: 0,
            breaks: 0,
            earlyBreaks: 0,
            maxConsumed: 0,
            consumedLengths: new Map(),
        },
    };
}

function sampleSize(stats, size) {
    stats.sizeSamples++;
    stats.sizeTotal += size;
    stats.maxSize = Math.max(stats.maxSize, size);
}

function changeLength(histogram, length, delta) {
    const count = (histogram.get(length) ?? 0) + delta;
    if (count === 0) histogram.delete(length);
    else histogram.set(length, count);
}

/**
 * Records logical collection operations, not the storage implementation's
 * internal copying work. Consecutive next() calls on one iterator are folded
 * into one row; any intervening operation (including another iterator) flushes
 * the row first, preserving order and dependency edges.
 */
export class TraceRecorder {
    paused = false;
    #fd;
    #lines = [];
    #pending = null;
    #objects = new WeakMap();
    #primitives = new Map();
    #primitiveKeys = new Set();
    #nextToken = 1;
    #versionSizes = [0];
    #successors = [];
    #nextIterator = 1;
    #phase = "setup";
    #stats = { setup: {}, battle: {} };
    #rows = 0;

    constructor(path) {
        this.#fd = openSync(path, "w");
    }

    #token(value) {
        if (value === undefined) return 0;
        const object = (typeof value === "object" && value !== null) || typeof value === "function";
        const map = object ? this.#objects : this.#primitives;
        let token = map.get(value);
        if (token === undefined) {
            token = this.#nextToken++;
            map.set(value, token);
        }
        return token;
    }

    #key(key) {
        const token = this.#token(key);
        if (
            (key === null || typeof key === "number" || typeof key === "string") &&
            !this.#primitiveKeys.has(token)
        ) {
            if (typeof key === "number" && !Number.isFinite(key)) {
                throw new Error("Non-finite primitive key cannot be encoded in JSONL");
            }
            this.#primitiveKeys.add(token);
            this.#emit(["KEY", token, key]);
        }
        return token;
    }

    #append(row) {
        this.#lines.push(JSON.stringify(row) + "\n");
        this.#rows++;
        if (this.#lines.length >= 4096) this.#flush();
    }

    #flush() {
        if (this.#lines.length === 0) return;
        const bytes = Buffer.from(this.#lines.join(""));
        this.#lines = [];
        let offset = 0;
        while (offset < bytes.length) {
            offset += writeSync(this.#fd, bytes, offset, bytes.length - offset);
        }
    }

    #emit(row) {
        this.#flushPending();
        this.#append(row);
    }

    #statsFor(kind) {
        return (this.#stats[this.#phase][kind] ??= newStats());
    }

    #access(kind, version, operation, read = false) {
        const stats = this.#statsFor(kind);
        stats.operations[operation]++;
        sampleSize(stats, this.#versionSizes[version]);
        if (this.#successors[version]) {
            if (read) stats.priorVersionReads++;
            else stats.priorVersionWrites++;
        }
        return stats;
    }

    #newVersion(size) {
        const version = this.#versionSizes.length;
        this.#versionSizes.push(size);
        return version;
    }

    create(kind, size = 0) {
        const version = this.#newVersion(size);
        const stats = this.#statsFor(kind);
        stats.operations.create++;
        sampleSize(stats, size);
        this.#emit(["CREATE", kind, version, size]);
        return version;
    }

    clone(kind, from, size) {
        this.#access(kind, from, "clone");
        const to = this.#newVersion(size);
        this.#successors[from] = true;
        this.#emit(["CLONE", kind, from, to, size]);
        return to;
    }

    get(kind, version, key, result) {
        this.#access(kind, version, "get", true);
        this.#emit(["GET", kind, version, this.#key(key), this.#token(result)]);
    }

    has(kind, version, key, result) {
        this.#access(kind, version, "has", true);
        this.#emit(["HAS", kind, version, this.#key(key), result]);
    }

    size(kind, version, size) {
        this.#access(kind, version, "size", true);
        this.#emit(["SIZE", kind, version, size]);
    }

    #write(kind, from, changed, size, operation) {
        const stats = this.#access(kind, from, operation);
        if (!changed) {
            stats.unchangedWrites++;
            return from;
        }
        stats.changedWrites++;
        stats.maxSize = Math.max(stats.maxSize, size);
        if (operation === "delete") stats.removals++;
        else if (size > this.#versionSizes[from]) stats.additions++;
        else stats.replacements++;
        this.#successors[from] = true;
        return this.#newVersion(size);
    }

    set(kind, from, key, value, changed, size, mode) {
        const to = this.#write(kind, from, changed, size, "set");
        this.#emit(["SET", kind, from, to, this.#key(key), this.#token(value), mode]);
        return to;
    }

    delete(kind, from, key, changed, size, mode) {
        const to = this.#write(kind, from, changed, size, "delete");
        this.#emit(["DELETE", kind, from, to, this.#key(key), mode]);
        return to;
    }

    iterator(kind, version, iterationKind, size, nativeIterator) {
        const stats = this.#access(kind, version, "open", true);
        const id = this.#nextIterator++;
        const iteration = {
            id,
            kind,
            iterationKind,
            size,
            stats,
            consumed: 0,
            completed: false,
        };
        stats.iteration.offered += size;
        changeLength(stats.iteration.consumedLengths, 0, 1);
        this.#emit(["OPEN", kind, version, id, iterationKind, size]);
        const recorder = this;
        return {
            [Symbol.iterator]() {
                return this;
            },
            next(...args) {
                const result = nativeIterator.next(...args);
                if (!recorder.paused) recorder.#consume(iteration, result);
                return result;
            },
            return(value) {
                if (!recorder.paused) recorder.#break(iteration);
                return nativeIterator.return?.(value) ?? { value, done: true };
            },
        };
    }

    #consume(iteration, result) {
        let tokens = [];
        if (!result.done) {
            if (iteration.iterationKind === "entries") {
                tokens = [this.#key(result.value[0]), this.#token(result.value[1])];
            } else if (iteration.iterationKind === "keys") {
                tokens = [this.#key(result.value)];
            } else {
                tokens = [this.#token(result.value)];
            }
        }
        if (this.#pending?.iteration !== iteration || this.#pending.done) {
            this.#flushPending();
            this.#pending = { iteration, count: 0, done: false, hash: 0 };
        }
        if (result.done) this.#pending.done = true;
        else {
            this.#pending.count++;
            for (const token of tokens) this.#pending.hash = hashToken(this.#pending.hash, token);
        }
    }

    #flushPending() {
        if (this.#pending === null) return;
        const { iteration, count, done, hash } = this.#pending;
        this.#pending = null;
        const stats = iteration.stats.iteration;
        stats.nextCalls += count + Number(done);
        stats.consumed += count;
        if (count > 0) {
            changeLength(stats.consumedLengths, iteration.consumed, -1);
            iteration.consumed += count;
            changeLength(stats.consumedLengths, iteration.consumed, 1);
            stats.maxConsumed = Math.max(stats.maxConsumed, iteration.consumed);
        }
        if (done && !iteration.completed) {
            stats.completed++;
            iteration.completed = true;
        }
        this.#append(["NEXT", iteration.kind, iteration.id, count, done, hash]);
    }

    #break(iteration) {
        this.#flushPending();
        const stats = iteration.stats.iteration;
        stats.breaks++;
        if (!iteration.completed && iteration.consumed < iteration.size) {
            stats.earlyBreaks++;
        }
        this.#append(["BREAK", iteration.kind, iteration.id]);
    }

    start(tick) {
        this.#emit(["START", tick]);
        this.#phase = "battle";
    }

    tick(tick) {
        this.#emit(["TICK", tick]);
    }

    close() {
        if (this.#fd === undefined) return;
        this.#flushPending();
        this.#flush();
        closeSync(this.#fd);
        this.#fd = undefined;
    }

    summary() {
        this.#flushPending();
        const phases = {};
        for (const [phase, groups] of Object.entries(this.#stats)) {
            phases[phase] = {};
            for (const [kind, stats] of Object.entries(groups)) {
                const { iteration, sizeTotal, sizeSamples, ...base } = stats;
                phases[phase][kind] = {
                    ...base,
                    meanObservedSize: sizeSamples === 0 ? 0 : sizeTotal / sizeSamples,
                    sizeSamples,
                    iteration: {
                        ...iteration,
                        meanConsumed:
                            stats.operations.open === 0
                                ? 0
                                : iteration.consumed / stats.operations.open,
                        meanOffered:
                            stats.operations.open === 0
                                ? 0
                                : iteration.offered / stats.operations.open,
                        consumedLengths: Object.fromEntries(
                            [...iteration.consumedLengths].sort(([left], [right]) => left - right),
                        ),
                    },
                };
            }
        }
        return {
            rows: this.#rows,
            versions: this.#versionSizes.length - 1,
            tokens: this.#nextToken - 1,
            iterators: this.#nextIterator - 1,
            phases,
        };
    }
}

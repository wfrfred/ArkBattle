import { registerHooks } from "node:module";

const core = new URL("../../../dist/core/", import.meta.url);
const nativeMapSize = Object.getOwnPropertyDescriptor(Map.prototype, "size").get;
const rawGet = Map.prototype.get;
const rawHas = Map.prototype.has;
const rawSet = Map.prototype.set;
const rawDelete = Map.prototype.delete;
const rawEntries = Map.prototype.entries;

let active = null;
let installed = false;

function requireRecording() {
    if (active?.recorder.paused) throw new Error("collection write during paused trace recording");
}

// Only the selected native maps are subclasses. Native storage, insertion
// order and mutation behavior are unchanged; no global Map patch is involved.
class TracedMap extends Map {
    get size() {
        const size = nativeMapSize.call(this);
        const meta = active?.versions.get(this);
        if (meta && !active.recorder.paused) active.recorder.size(meta.kind, meta.version, size);
        return size;
    }

    get(key) {
        const result = rawGet.call(this, key);
        const meta = active?.versions.get(this);
        if (meta && !active.recorder.paused)
            active.recorder.get(meta.kind, meta.version, key, result);
        return result;
    }

    has(key) {
        const result = rawHas.call(this, key);
        const meta = active?.versions.get(this);
        if (meta && !active.recorder.paused)
            active.recorder.has(meta.kind, meta.version, key, result);
        return result;
    }

    set(key, value) {
        const meta = active?.versions.get(this);
        if (!meta) return rawSet.call(this, key, value);
        requireRecording();
        const changed = !rawHas.call(this, key) || !Object.is(rawGet.call(this, key), value);
        rawSet.call(this, key, value);
        meta.version = active.recorder.set(
            meta.kind,
            meta.version,
            key,
            value,
            changed,
            nativeMapSize.call(this),
            "draft",
        );
        return this;
    }

    delete(key) {
        const meta = active?.versions.get(this);
        if (!meta) return rawDelete.call(this, key);
        requireRecording();
        const removed = rawDelete.call(this, key);
        meta.version = active.recorder.delete(
            meta.kind,
            meta.version,
            key,
            removed,
            nativeMapSize.call(this),
            "draft",
        );
        return removed;
    }

    clear() {
        if (active?.versions.has(this))
            throw new Error("unrecorded Map.clear on a traced collection");
        return Map.prototype.clear.call(this);
    }

    keys() {
        return traceMapIterator(this, "keys", Map.prototype.keys.call(this));
    }

    values() {
        return traceMapIterator(this, "values", Map.prototype.values.call(this));
    }

    entries() {
        return traceMapIterator(this, "entries", rawEntries.call(this));
    }

    [Symbol.iterator]() {
        return this.entries();
    }

    forEach(callback, thisArg) {
        if (
            !active?.versions.has(this) ||
            active.recorder.paused ||
            typeof callback !== "function"
        ) {
            return Map.prototype.forEach.call(this, callback, thisArg);
        }
        for (const [key, value] of this.entries()) callback.call(thisArg, value, key, this);
    }
}

function traceMapIterator(map, iterationKind, iterator) {
    const meta = active?.versions.get(map);
    return meta && !active.recorder.paused
        ? active.recorder.iterator(
              meta.kind,
              meta.version,
              iterationKind,
              nativeMapSize.call(map),
              iterator,
          )
        : iterator;
}

// Unit and Lifetime now return immutable roots from every write. The wrapper
// follows that contract, including identity for unchanged writes and lazy
// readers of old roots; unlike the native drafts it never edits version metadata
// in place on a changed write.
class TracedPersistentMap {
    #root;

    constructor(root) {
        this.#root = root;
    }

    get size() {
        const size = this.#root.size;
        const meta = active?.versions.get(this);
        if (meta && !active.recorder.paused) active.recorder.size(meta.kind, meta.version, size);
        return size;
    }

    get(key) {
        const result = this.#root.get(key);
        const meta = active?.versions.get(this);
        if (meta && !active.recorder.paused)
            active.recorder.get(meta.kind, meta.version, key, result);
        return result;
    }

    has(key) {
        const result = this.#root.has(key);
        const meta = active?.versions.get(this);
        if (meta && !active.recorder.paused)
            active.recorder.has(meta.kind, meta.version, key, result);
        return result;
    }

    set(key, value) {
        requireRecording();
        const root = this.#root.set(key, value);
        const changed = root !== this.#root;
        const next = changed ? new TracedPersistentMap(root) : this;
        const meta = active?.versions.get(this);
        if (meta) {
            const version = active.recorder.set(
                meta.kind,
                meta.version,
                key,
                value,
                changed,
                root.size,
                "store",
            );
            active.versions.set(next, { kind: meta.kind, version });
        }
        return next;
    }

    delete(key) {
        requireRecording();
        const root = this.#root.delete(key);
        const changed = root !== this.#root;
        const next = changed ? new TracedPersistentMap(root) : this;
        const meta = active?.versions.get(this);
        if (meta) {
            const version = active.recorder.delete(
                meta.kind,
                meta.version,
                key,
                changed,
                root.size,
                "store",
            );
            active.versions.set(next, { kind: meta.kind, version });
        }
        return next;
    }

    #iterate(kind) {
        const iterator = this.#root[kind]();
        const meta = active?.versions.get(this);
        return meta && !active.recorder.paused
            ? active.recorder.iterator(meta.kind, meta.version, kind, this.#root.size, iterator)
            : iterator;
    }

    keys() {
        return this.#iterate("keys");
    }
    values() {
        return this.#iterate("values");
    }
    entries() {
        return this.#iterate("entries");
    }
    [Symbol.iterator]() {
        return this.entries();
    }

    forEach(callback, thisArg) {
        for (const [key, value] of this.entries()) callback.call(thisArg, value, key, this);
    }
}

export function newTrackedPersistentMap(kind, root) {
    if (!active) return root;
    requireRecording();
    const map = new TracedPersistentMap(root);
    active.versions.set(map, { kind, version: active.recorder.create(kind, root.size) });
    return map;
}

// These helpers are imported by precisely the compiled native-map callsites
// listed below. The copy itself is implementation work, not a caller scan.
export function newTrackedMap(kind) {
    if (!active) return new Map();
    requireRecording();
    const map = new TracedMap();
    active.versions.set(map, { kind, version: active.recorder.create(kind, 0) });
    return map;
}

export function cloneTrackedMap(source) {
    if (!active) return new Map(source);
    requireRecording();
    const original = active.versions.get(source);
    if (!original || !(source instanceof TracedMap))
        throw new Error("traced Map clone lost source version");
    const map = new TracedMap();
    for (const [key, value] of rawEntries.call(source)) rawSet.call(map, key, value);
    active.versions.set(map, {
        kind: original.kind,
        version: active.recorder.clone(original.kind, original.version, nativeMapSize.call(source)),
    });
    return map;
}

// This is an implementation-specific instrumentation manifest. Unexpected source
// changes fail instead of silently recording an incomplete collection trace.
const transforms = new Map(
    [
        [
            "battlefield/state.js",
            [
                [
                    "units: smallArrayMap()",
                    'units: newTrackedPersistentMap("Unit", smallArrayMap())',
                    1,
                ],
                ["occupancy: new Map()", 'occupancy: newTrackedMap("Occupancy")', 1],
                [
                    "projectiles: Store.empty(smallArrayMap)",
                    'projectiles: Store.empty("Projectile", smallArrayMap)',
                    1,
                ],
            ],
        ],
        [
            "effect/effects.js",
            [
                [
                    "new Effects(Store.empty(radixMap), new Map())",
                    'new Effects(Store.empty("Effect", radixMap), newTrackedMap("EffectHost"))',
                    1,
                ],
                ["new Map(this.#hosts)", "cloneTrackedMap(this.#hosts)", 1],
            ],
        ],
        [
            "battle/state.js",
            [["deployments: Store.empty()", 'deployments: Store.empty("Deployment")', 1]],
        ],
        [
            "battle/deployment/deck/deck.js",
            [["cards: Store.empty()", 'cards: Store.empty("Card")', 1]],
        ],
        ["unit/capability/action/actions.js", [["Store.empty()", 'Store.empty("Action")', 1]]],
        [
            "lifetime/lifetime.js",
            [["nodes: radixMap()", 'nodes: newTrackedPersistentMap("Lifetime", radixMap())', 1]],
        ],
        [
            "battlefield/unit.js",
            [["new Map(state.occupancy)", "cloneTrackedMap(state.occupancy)", 1]],
        ],
    ].map(([path, replacements]) => [new URL(path, core).href, replacements]),
);

function transformedSource(url, source, replacements) {
    for (const [before, after, expected] of replacements) {
        const matches = source.split(before).length - 1;
        if (matches !== expected) {
            throw new Error(
                `trace instrumentation expected ${expected} occurrences of ${before} in ${url}, got ${matches}`,
            );
        }
        source = source.replaceAll(before, after);
    }
    if (replacements.some(([, after]) => /(?:new|clone)Tracked(?:Persistent)?Map/.test(after))) {
        source = `import { newTrackedMap, cloneTrackedMap, newTrackedPersistentMap } from ${JSON.stringify(import.meta.url)};\n${source}`;
    }
    return source;
}

function patchStore(Store, query, context) {
    const { recorder, versions } = context;
    const proto = Store.prototype;
    const methods = Object.getOwnPropertyDescriptors(proto);
    const empty = Store.empty;
    const size = methods.size.get;

    Store.empty = function (kind, ...args) {
        if (typeof kind !== "string")
            throw new Error("unlabelled Store.empty in instrumented Core");
        requireRecording();
        const store = empty.call(this, ...args);
        versions.set(store, { kind, version: recorder.create(kind, 0) });
        return store;
    };

    Object.defineProperty(proto, "size", {
        ...methods.size,
        get() {
            const count = size.call(this);
            const meta = versions.get(this);
            if (meta && !recorder.paused) recorder.size(meta.kind, meta.version, count);
            return count;
        },
    });

    proto.get = function (key) {
        const result = methods.get.value.call(this, key);
        const meta = versions.get(this);
        if (meta && !recorder.paused) recorder.get(meta.kind, meta.version, key, result);
        return result;
    };

    for (const kind of ["keys", "values"]) {
        proto[kind] = function () {
            const sequence = methods[kind].value.call(this);
            const meta = versions.get(this);
            if (!meta) return sequence;
            // A Query can be materialized zero, one, or several times, even
            // after a later version is produced. Open only on iterator access.
            return query.create(() => {
                const iterator = sequence[Symbol.iterator]();
                return recorder.paused
                    ? iterator
                    : recorder.iterator(meta.kind, meta.version, kind, size.call(this), iterator);
            });
        };
    }

    for (const method of ["add", "replace", "remove"]) {
        proto[method] = function (key, ...args) {
            const original = versions.get(this);
            if (original) requireRecording();
            const next = methods[method].value.call(this, key, ...args);
            if (original) {
                const changed = next !== this;
                const count = size.call(next);
                const version =
                    method === "remove"
                        ? recorder.delete(
                              original.kind,
                              original.version,
                              key,
                              changed,
                              count,
                              "store",
                          )
                        : recorder.set(
                              original.kind,
                              original.version,
                              key,
                              args[0],
                              changed,
                              count,
                              "store",
                          );
                versions.set(next, { kind: original.kind, version });
            }
            return next;
        };
    }

    return () => {
        Store.empty = empty;
        for (const key of ["size", "get", "keys", "values", "add", "replace", "remove"]) {
            Object.defineProperty(proto, key, methods[key]);
        }
    };
}

/** Install in a fresh Node process before importing the battle/scenario graph. */
export async function installInstrumentation(recorder) {
    if (installed) throw new Error("trace instrumentation requires a fresh process");
    installed = true;
    const [{ Store }, query] = await Promise.all([
        import(new URL("common/collection/store.js", core).href),
        import(new URL("common/query.js", core).href),
    ]);
    const context = { recorder, versions: new WeakMap() };
    active = context;
    const restoreStore = patchStore(Store, query, context);
    const loaded = new Set();
    const hooks = registerHooks({
        load(url, loadContext, nextLoad) {
            const result = nextLoad(url, loadContext);
            const replacements = transforms.get(url);
            if (!replacements) return result;
            const source =
                typeof result.source === "string"
                    ? result.source
                    : Buffer.from(result.source).toString("utf8");
            const transformed = transformedSource(url, source, replacements);
            loaded.add(url);
            return { ...result, source: transformed };
        },
    });
    return {
        versionOf(value) {
            const meta = context.versions.get(value);
            return meta && { ...meta };
        },
        assertCoverage() {
            const missing = [...transforms.keys()].filter((url) => !loaded.has(url));
            if (missing.length)
                throw new Error(
                    `trace instrumentation modules not transformed: ${missing.join(", ")}`,
                );
        },
        restore() {
            hooks.deregister();
            restoreStore();
            active = null;
        },
    };
}

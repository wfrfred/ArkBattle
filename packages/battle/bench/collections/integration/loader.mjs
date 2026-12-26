import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { candidates } from "../candidates/ordered.mjs";
import { smallArrayCandidate } from "../candidates/small-array.mjs";
import { nativeMap } from "../../../dist/core/common/collection/persistent-map.js";
import { smallArrayMap } from "../../../dist/core/common/collection/small-array.js";
import { radixMap } from "../../../dist/core/common/collection/radix.js";
import { DraftMap, CandidateMap } from "./adapters.mjs";

const core = new URL("../../../dist/core/", import.meta.url);
const backends = new Map([...candidates, smallArrayCandidate].map((entry) => [entry.id, entry]));
const production = new Map([
    ["Unit", "small-array"],
    ["Occupancy", "copy-map"],
    ["Effect", "radix-32"],
    ["EffectHost", "copy-map"],
    ["Projectile", "small-array"],
    ["Lifetime", "radix-32"],
    ["Action", "copy-map"],
    ["Deployment", "copy-map"],
    ["Card", "copy-map"],
]);
const productionFactories = new Map([
    ["copy-map", nativeMap],
    ["small-array", smallArrayMap],
    ["radix-32", radixMap],
]);

// Only the selected family allocation/clone sites are transformed. Validate
// every expected occurrence before registering the loader, even when a given
// scenario would not execute a particular path.
const manifest = new Map([
    [
        "Unit",
        [["battlefield/state.js", "units: smallArrayMap()", 'units: candidateMap("Unit")', 1]],
    ],
    [
        "Occupancy",
        [
            ["battlefield/state.js", "occupancy: new Map()", 'occupancy: draftMap("Occupancy")', 1],
            [
                "battlefield/unit.js",
                "new Map(state.occupancy)",
                "cloneDraftMap(state.occupancy)",
                1,
            ],
        ],
    ],
    [
        "Effect",
        [
            [
                "effect/effects.js",
                "Store.empty(radixMap)",
                'Store.empty(() => candidateMap("Effect"))',
                1,
            ],
        ],
    ],
    [
        "EffectHost",
        [
            ["effect/effects.js", "new Map()", 'draftMap("EffectHost")', 1],
            ["effect/effects.js", "new Map(this.#hosts)", "cloneDraftMap(this.#hosts)", 1],
        ],
    ],
    [
        "Projectile",
        [
            [
                "battlefield/state.js",
                "projectiles: Store.empty(smallArrayMap)",
                'projectiles: Store.empty(() => candidateMap("Projectile"))',
                1,
            ],
        ],
    ],
    [
        "Lifetime",
        [["lifetime/lifetime.js", "nodes: radixMap()", 'nodes: candidateMap("Lifetime")', 1]],
    ],
    [
        "Action",
        [
            [
                "unit/capability/action/actions.js",
                "Store.empty()",
                'Store.empty(() => candidateMap("Action"))',
                1,
            ],
        ],
    ],
    [
        "Deployment",
        [
            [
                "battle/state.js",
                "deployments: Store.empty()",
                'deployments: Store.empty(() => candidateMap("Deployment"))',
                1,
            ],
        ],
    ],
    [
        "Card",
        [
            [
                "battle/deployment/deck/deck.js",
                "cards: Store.empty()",
                'cards: Store.empty(() => candidateMap("Card"))',
                1,
            ],
        ],
    ],
]);

export function parseSelection(input = "") {
    const selection = new Map();
    if (!input.trim()) return selection;
    for (const pair of input.split(",")) {
        const [family, id, extra] = pair.trim().split(":");
        if (extra !== undefined || !manifest.has(family) || !backends.has(id)) {
            throw new Error(`invalid collection selection: ${pair} (expected Family:candidate)`);
        }
        if (selection.has(family)) throw new Error(`duplicate collection selection: ${family}`);
        selection.set(family, backends.get(id));
    }
    return selection;
}

export function prepareSources(selection, read = (url) => readFileSync(url, "utf8")) {
    const sources = new Map();
    for (const [family, backend] of selection) {
        if (backend.id === production.get(family)) continue;
        for (const [path, before, after, expected] of manifest.get(family)) {
            const url = new URL(path, core);
            const source = sources.get(url.href) ?? read(url);
            const count = source.split(before).length - 1;
            if (count !== expected) {
                throw new Error(
                    `collection integration expected ${expected} occurrences of ${before} in ${path}, got ${count}`,
                );
            }
            sources.set(url.href, source.replaceAll(before, after));
        }
    }
    for (const [url, source] of sources) {
        sources.set(
            url,
            `import { draftMap, cloneDraftMap, candidateMap } from ${JSON.stringify(import.meta.url)};\n${source}`,
        );
    }
    return sources;
}

const selection = parseSelection(process.env.ARKBATTLE_COLLECTIONS);

export function candidateMap(family) {
    const backend = selection.get(family);
    if (!backend) throw new Error(`unselected collection: ${family}`);
    const factory = productionFactories.get(backend.id);
    return factory === undefined ? new CandidateMap(backend.create()) : factory();
}

export function draftMap(family) {
    return new DraftMap(candidateMap(family));
}

export function cloneDraftMap(source) {
    return source.clone();
}

const sources = prepareSources(selection);
if (sources.size > 0) {
    registerHooks({
        load(url, context, nextLoad) {
            const result = nextLoad(url, context);
            const source = sources.get(url);
            return source === undefined ? result : { ...result, source };
        },
    });
}

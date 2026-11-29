import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { candidates } from "../ordered.mjs";
import { smallArrayCandidate } from "../small-array.mjs";
import { DraftMap, CandidateStore } from "./adapters.mjs";

const core = new URL("../../../dist/core/", import.meta.url);
const backends = new Map([...candidates, smallArrayCandidate].map((entry) => [entry.id, entry]));

// Only the selected family allocation/clone sites are transformed. Validate
// every expected occurrence before registering the loader, even when a given
// scenario would not execute a particular path.
const manifest = new Map([
    [
        "Unit",
        [
            ["battlefield/state.js", "units: new Map()", 'units: draftMap("Unit")', 1],
            ["battlefield/unit.js", "new Map(state.units)", "cloneDraftMap(state.units)", 1],
        ],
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
    ["Effect", [["effect/effects.js", "Store.empty()", 'candidateStore("Effect")', 1]]],
    [
        "EffectHost",
        [
            ["effect/effects.js", "new Map()", 'draftMap("EffectHost")', 1],
            ["effect/effects.js", "new Map(this.#hosts)", "cloneDraftMap(this.#hosts)", 2],
        ],
    ],
    [
        "Projectile",
        [
            [
                "battlefield/state.js",
                "projectiles: Store.empty()",
                'projectiles: candidateStore("Projectile")',
                1,
            ],
        ],
    ],
    [
        "Lifetime",
        [
            ["lifetime/lifetime.js", "nodes: new Map()", 'nodes: draftMap("Lifetime")', 1],
            ["lifetime/operations.js", "new Map(nodes)", "cloneDraftMap(nodes)", 3],
            [
                "lifetime/operations.js",
                "new Map(battle.lifetime.nodes)",
                "cloneDraftMap(battle.lifetime.nodes)",
                2,
            ],
        ],
    ],
    [
        "Action",
        [["unit/capability/action/actions.js", "Store.empty()", 'candidateStore("Action")', 1]],
    ],
    [
        "Card",
        [
            [
                "battle/deployment/deck/deck.js",
                "cards: Store.empty()",
                'cards: candidateStore("Card")',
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
        if (backend.id === "copy-map") continue;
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
            `import { draftMap, cloneDraftMap, candidateStore } from ${JSON.stringify(import.meta.url)};\n${source}`,
        );
    }
    return sources;
}

const selection = parseSelection(process.env.ARKBATTLE_COLLECTIONS);

function createRoot(family) {
    const backend = selection.get(family);
    if (!backend || backend.id === "copy-map") throw new Error(`unselected collection: ${family}`);
    return backend.create();
}

export function draftMap(family) {
    return new DraftMap(createRoot(family));
}

export function cloneDraftMap(source) {
    return source.clone();
}

export function candidateStore(family) {
    return new CandidateStore(createRoot(family));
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

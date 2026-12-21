import { loadPresentation, type ContentPresentation } from "arkbattle-web/integration";

let bodyEffects: Promise<ReadonlyMap<string, string>> | undefined;

async function loadBodyEffects(): Promise<ReadonlyMap<string, string>> {
    try {
        const response = await fetch("/unit-bodies.json", { signal: AbortSignal.timeout(10_000) });
        const bindings: unknown = response.ok ? await response.json() : null;
        if (!bindings || typeof bindings !== "object" || Array.isArray(bindings)) {
            return new Map();
        }
        const entries = Object.entries(bindings);
        return entries.every(([, key]) => typeof key === "string") ? new Map(entries) : new Map();
    } catch {
        return new Map();
    }
}

const enemiesWithHpAndAmmo = new Set([
    "enemy_10087_hlchgr",
    "enemy_10088_hlsnip",
    "enemy_10088_hlsnip_2",
    "enemy_1213_mtrsnp",
    "enemy_1216_cansld",
    "enemy_1219_mtrbty",
]);

export async function loadSandboxPresentation(ids: Iterable<string>): Promise<ContentPresentation> {
    const [presentation, bodies] = await Promise.all([
        loadPresentation(ids),
        (bodyEffects ??= loadBodyEffects()),
    ]);
    return {
        ...presentation,
        bodyEffects: presentation.bodyEffects
            ? new Map([...bodies, ...presentation.bodyEffects])
            : bodies,
        alwaysShowHp: new Set([...enemiesWithHpAndAmmo, ...(presentation.alwaysShowHp ?? [])]),
        spAsAmmo: new Set([...enemiesWithHpAndAmmo, ...(presentation.spAsAmmo ?? [])]),
    };
}

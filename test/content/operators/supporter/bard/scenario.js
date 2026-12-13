import { deployOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve as skadi } from "../../../../../dist/content/operators/supporter/bard/skadi-the-corrupting-heart/parameters.js";
import * as singer from "../../../../../dist/content/operators/supporter/bard/skadi-the-corrupting-heart/unit.js";
import { resolve as civilight } from "../../../../../dist/content/operators/supporter/bard/civilight-eterna/parameters.js";
import * as king from "../../../../../dist/content/operators/supporter/bard/civilight-eterna/unit.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";

export const x = { id: "uniequip_002_skadi2", level: 3 };
export const y = { id: "uniequip_003_skadi2", level: 3 };
export const story = { id: "uniequip_002_cetsyr", level: 3 };
function setup(resolve, unit, skillIndex, module, potential) {
    const parameters = resolve(
        { elite: 2, level: 90, trust: 100, potential, skillIndex, skillLevel: 10, module },
        tables,
    );
    return deployOperator(unit, parameters, [3, 3], { rows: 8, columns: 10 });
}
export function skadiHost(index, module = null, potential = 1) {
    return setup(skadi, singer, index, module, potential);
}
export function civilightHost(index, module = null, potential = 1) {
    return setup(civilight, king, index, module, potential);
}
export function ally(state, position, groups = []) {
    return target(state, position, {
        side: { value: "ALLY" },
        profession: { base: "GUARD", sub: "LORD", extra: [] },
        tags: { groups, filters: [] },
    });
}
export function attach(state, host, definition) {
    return install(state, host, definition, {
        source: null,
        scopes: [],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    }).state;
}
export const attack = (state, host) => resolveAttack(state, host.get(state));
export const speed = (state, host) => resolveRecoverySpeed(state, host.get(state));
export const hp = (state, host) => host.get(state).vitality.health.hp;

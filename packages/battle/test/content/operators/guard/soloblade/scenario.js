import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/soloblade/utage/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/soloblade/utage/unit.js";
import { resolve as resolveHellagur } from "../../../../../dist/content/operators/guard/soloblade/hellagur/parameters.js";
import * as hellagurUnit from "../../../../../dist/content/operators/guard/soloblade/hellagur/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { deployOperator, placeOperator, target as addTarget } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
export const build = (configuration = {}) => resolve({ ...base, ...configuration }, tables);
const options = { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite };
export const setup = (configuration = {}) => placeOperator(
    battle([], options), create(build(configuration)), [1, 0],
);
export const hellagur = (configuration = {}) => deployOperator(
    hellagurUnit, resolveHellagur({ ...base, level: 90, ...configuration }, tables), [1, 0], options,
);

export function target(state, side = "ENEMY", position = [2, 0], maxHp = 10000) {
    return addTarget(state, position, {
        side: { value: side }, profession: { base: "TRAP", sub: null, extra: [] },
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
        blockable: { volume: 1, restrictions: [] },
        vitality: vitality(maxHp),
    });
}
export const hp = (state, host) => host.get(state).vitality.health.hp;
export const hit = (state, target, power, type = "TRUE", source = null) => damage(state, { attackHit: null, source, target, parameters: parameters(power, type) });

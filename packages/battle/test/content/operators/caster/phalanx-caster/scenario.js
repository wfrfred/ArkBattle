import { resolve as resolveCarnelian } from "../../../../../dist/content/operators/caster/phalanx-caster/carnelian/parameters.js";
import * as carnelian from "../../../../../dist/content/operators/caster/phalanx-caster/carnelian/unit.js";
import { resolve as resolvePramanix } from "../../../../../dist/content/operators/caster/phalanx-caster/pramanix-the-prerita/parameters.js";
import * as pramanix from "../../../../../dist/content/operators/caster/phalanx-caster/pramanix-the-prerita/unit.js";
import { tables } from "../../../../helpers/tables.js";
import { deployOperator, target } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10 };
export function deployCarnelian(skillIndex, module = null) {
    const p = resolveCarnelian({ ...profile, skillIndex, module }, tables);
    return { ...deployOperator(carnelian, p, [2, 1]), p };
}
export function deployPramanix(
    skillIndex,
    options = {},
    module = { id: "uniequip_002_sbell2", level: 3 },
) {
    const p = resolvePramanix({ ...profile, skillIndex, module }, tables);
    return { ...deployOperator(pramanix, p, [2, 1], options), p };
}
export function walker(battle, position, extra = {}, initial = {}) {
    return target(
        battle,
        position,
        {
            vitality: vitality(100000),
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0.1,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
            },
            ...extra,
        },
        { locomotion: { mode: "WALK" }, ...initial },
    );
}
export function hp(state, target) {
    return target.get(state).vitality.health.hp;
}

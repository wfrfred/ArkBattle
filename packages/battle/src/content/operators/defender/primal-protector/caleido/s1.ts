import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee, hatred } from "../../../../common/targeting.js";
import { selectByBlockCapacity } from "../../../common/group-attack.js";
import { normalBehavior, slot, strike, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Caleido } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const selected = replacement.create<object, object, Caleido>({
        ...slot,
        skill,
        normal: normalBehavior(),
        enhanced: {
            hasTarget: (battle, unit) => hasMelee(battle, unit, resolveRange(unit)),
            prepare: (battle, host) => ({
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    targets: selectByBlockCapacity(battle, host.get(battle)!, hatred(battle)),
                    timing,
                    data: {},
                },
            }),
            onStart: faceTarget,
            output: (battle, host, self) =>
                strike(battle, host, self, skill.attackScale, skill.maniaRatio),
        },
    });

    return { ...selected, definitions: [selected.action] };
}

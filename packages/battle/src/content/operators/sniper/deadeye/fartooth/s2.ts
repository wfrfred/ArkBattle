import { blockerOf } from "../../../../../core/battle/blocking/index.js";
import { inRange } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { ref, update } from "../../../../../core/unit/index.js";
import { eligible, type candidates } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Fartooth } from "./unit.js";

const ally = side("ALLY");

const supported: typeof candidates = (battle, self) => {
    const local = inRange(self.position, resolveRange(self));

    return eligible(battle, self).filter((target) => {
        if (local(target)) {
            return true;
        }
        if (!blockable.hasBlockable(target)) {
            return false;
        }

        const blocker = blockerOf(battle, ref(target))?.get(battle);

        return blocker?.lifecycle === "ACTIVE" && ally(blocker);
    });
};

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const shot = {
        id: "fartooth/ally-support",
        projectile: "projectile_chr_fartth_s2",
        collect: supported,
    };
    const speed = actions.setSpeedContribution({
        id: skill.id,
        group: null,
        value: [modifier({ addition: skill.speed })],
    });
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => update(battle, host, speed),
            onEnd: (battle, host) =>
                update(battle, host, actions.removeSpeedContribution(skill.id)),
        },
    } satisfies Definition<object, object, Fartooth>;

    return { definition, shot, opening: null };
}

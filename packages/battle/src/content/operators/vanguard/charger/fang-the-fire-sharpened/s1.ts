import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../../core/hook.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { faceTarget, type ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { normalMeleeSlot, strikeTargets } from "../../../common/attack.js";
import { recoverDp } from "../../dp.js";
import { normal, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { FangTheFireSharpened } from "./unit.js";

const timing: ScaledAttackTiming = {
    ...normalTiming,
    triggers: [
        { type: "RELEASE", offsetTicks: 10 },
        { type: "RELEASE", offsetTicks: 17.5 },
    ],
};

const enemySide = side("ENEMY");

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const selected = replacement.create<object, object, FangTheFireSharpened>({
        ...normalMeleeSlot,
        skill,
        normal,
        enhanced: {
            hasTarget: (battle, source) => hasMelee(battle, source, resolveRange(source)),
            prepare(battle, host) {
                const source = host.get(battle)!;

                return {
                    state: battle,
                    value: {
                        hitType: "PHYSICAL",
                        timing,
                        targets: melee(battle, source, resolveRange(source), 1),
                        data: {},
                    },
                };
            },
            onStart: faceTarget,
            output: (battle, host, self) => strikeTargets(battle, host, self, skill.attackScale),
        },
    });
    const hooks = Hooks.empty().set(targetKilled, {
        id: "fang-the-fire-sharpened/penetrating-spear",
        priority: 0,
        invoke(battle, { killer, unit }) {
            const source = killer?.get(battle);

            return {
                state:
                    enemySide(unit) &&
                    source !== undefined &&
                    hasSkill(source) &&
                    source.skill.activation?.lifecycle === "ACTIVE"
                        ? recoverDp(battle, ref(source), skill.extraKillDp)
                        : battle,
                value: undefined,
            };
        },
    });

    return { ...selected, hooks };
}

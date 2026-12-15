import type { State as BattleState } from "../../../../core/battle/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { value } from "../../../../data/blackboard.js";
import { faceTarget, type SingleScaledAttackTiming } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import * as replacement from "../../../common/actions/replacement.js";
import { melee } from "../../../common/targeting.js";
import { normalMeleeSlot } from "../../common/attack.js";
import { resolveSp, type SelectedSkill } from "../../common/parameters/skill.js";
import type { Operator } from "../../common/unit.js";
import { heal, lowestHp, wounded } from "./healing.js";

export function resolveFirstAid({ id, level }: SelectedSkill) {
    if (level.range === null) {
        throw new TypeError("First Aid requires a healing range");
    }

    return {
        type: "S1" as const,
        id,
        cost: level.cost,
        sp: resolveSp(level, "TIME"),
        range: level.range,
        scale: value(level.blackboard, "heal_scale"),
    };
}

export function firstAid<H extends Operator & SkillCapability>(
    skill: ReturnType<typeof resolveFirstAid>,
    attackTiming: SingleScaledAttackTiming,
    healingTiming: SingleScaledAttackTiming,
) {
    function candidates(battle: BattleState, source: H) {
        return wounded(battle, source, skill.range).filter((target) => hpRatio(target) <= 0.5);
    }

    return replacement.create<object, object, H>({
        ...normalMeleeSlot,
        skill,
        normal: {
            prepare(battle, host) {
                const source = host.get(battle)!;

                return {
                    state: battle,
                    value: {
                        hitType: "PHYSICAL",
                        timing: attackTiming,
                        targets: melee(battle, source, resolveRange(source), 1),
                        data: {},
                    },
                };
            },
            onStart: faceTarget,
            output: meleeOutput("PHYSICAL"),
        },
        enhanced: {
            hasTarget: (battle, source) => candidates(battle, source).some(() => true),
            prepare: (battle, host) => ({
                state: battle,
                value: {
                    hitType: null,
                    timing: healingTiming,
                    targets: lowestHp(battle, candidates(battle, host.get(battle)!), 1),
                    data: {},
                },
            }),
            onStart: faceTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output: (battle, host, self) =>
                heal(battle, host, self, self.state.round.targets, skill.scale),
        },
    });
}

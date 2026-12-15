import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../../core/common/ref.js";
import {
    create as replacement,
    type ReplacementBehavior,
} from "../../../../common/actions/replacement.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import { resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { phase } from "../trait.js";
import { meleeTargets, normalOutput, prepareStrike, timing } from "./attack.js";
import { loseHp } from "./loss.js";
import type { Parameters } from "./parameters.js";
import type { Kazemaru } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const normal: ReplacementBehavior<object, object, Kazemaru> = {
        prepare(battle, host) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value: {
                    data: {},
                    hitType: "PHYSICAL",
                    timing,
                    targets: meleeTargets(battle, unit),
                },
            };
        },
        onStart: faceTarget,
        output: normalOutput,
    };

    return replacement<object, object, Kazemaru>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (battle) => ({ state: battle, value: {} }),
        normal,
        enhanced: {
            ...normal,
            hasTarget: (battle, self) =>
                phase(battle, ref(self)) === "BODY" && meleeTargets(battle, self).length > 0,
            output(battle, host, self) {
                const prepared = prepareStrike(battle, host, self.state.round, skill.scale);
                if (prepared === null) {
                    return battle;
                }

                let current = prepared.state;
                const unit = host.get(current);
                if (
                    prepared.value !== undefined &&
                    unit?.lifecycle === "ACTIVE" &&
                    phase(current, host) === "BODY"
                ) {
                    const maxHp = resolveMaxHp(unit.definition.vitality, unit.vitality);
                    current = loseHp(current, host, maxHp * skill.hpRatio);
                }

                return damage.apply({ ...prepared, state: current }).state;
            },
        },
        skill,
    });
}

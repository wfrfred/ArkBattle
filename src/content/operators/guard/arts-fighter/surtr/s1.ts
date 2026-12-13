import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { artsOutput } from "../attack.js";
import { normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Surtr } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const id = "surtr/flame-recovery";

    const prepare: replacement.ReplacementBehavior<object, object, Surtr>["prepare"] = (
        battle,
        host,
    ) => {
        const source = host.get(battle)!;

        return {
            state: battle,
            value: {
                hitType: "ARTS",
                timing: normalTiming,
                data: {},
                targets: melee(battle, source, resolveRange(source), 1),
            },
        };
    };

    return replacement.create<object, object, Surtr>({
        id: "normal-attack",
        applyWay: "MELEE",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        skill,
        normal: { prepare, onStart: faceTarget, output: artsOutput },
        enhanced: {
            hasTarget: (battle, self) => hasMelee(battle, self, resolveRange(self)),
            prepare,
            onStart(battle, host, self) {
                const execution = ref(self);
                battle = update(
                    battle,
                    host,
                    setHook(targetKilled, {
                        id,
                        priority: 0,
                        accepts: (current) => execution.get(current)?.lifecycle === "ACTIVE",
                        invoke: (current) => ({
                            state: skills.modify(current, host, skill.sp.capacity, true).state,
                            value: undefined,
                        }),
                    }),
                );

                return faceTarget(battle, host, self);
            },
            output(battle, host, self) {
                const target = self.state.round.targets[0];
                if (!canReceiveHp(battle, target)) {
                    return battle;
                }

                return damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: roundHit(self.state.round),
                        applyWay: "MELEE",
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power: resolveAttack(battle, host.get(battle)!),
                                multiplier: skill.scale,
                            },
                        },
                    }),
                ).state;
            },
            onEnd: (battle, host) => update(battle, host, removeHook(targetKilled, id)),
        },
    });
}

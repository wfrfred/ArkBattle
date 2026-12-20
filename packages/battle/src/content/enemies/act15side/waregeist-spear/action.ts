import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { hasAction, setState } from "../../../../core/unit/capability/action/index.js";
import {
    hasOffense,
    removeAttackContribution,
    setAttackContribution,
} from "../../../../core/unit/capability/offense/index.js";
import { entered, ref, removing, update } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import { releaseCompanions } from "../../mechanics/waregeist/body.js";
import type { Parameters } from "./parameters.js";

const id = "waregeist-spear/blades";

export function blades(parameters: Parameters, attack: ReturnType<typeof createAttack>) {
    return Hooks.empty()
        .set(removing, {
            id: "waregeist-spear/death-spawn",
            priority: 0,
            invoke(battle, departure) {
                const { unit } = departure;
                if (!hasAction(unit)) {
                    throw new TypeError("missing spear attack");
                }

                const count = Math.max(1, unit.action.actions.get(attack)!.state.remaining);

                return {
                    state: releaseCompanions(battle, departure, parameters.companion, count),
                    value: undefined,
                };
            },
        })
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (hasOffense(self)) {
                    battle = update(
                        battle,
                        ref(self),
                        setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: parameters.attackBonus })],
                        }),
                    );
                }

                return { state: battle, value: undefined };
            },
        });
}

export function createAttack({ count }: Parameters) {
    const strike = meleeOutput("PHYSICAL");

    return createPrepared<{ readonly remaining: number }, object, Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: { remaining: count } }),
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: selectBlocker(battle, host.get(battle)!),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 40,
                        triggers: [{ type: "RELEASE", offsetTicks: 16 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                    hitType: "PHYSICAL",
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self, action, index) {
            const { remaining } = action.get(battle)!.state;
            if (remaining > 0) {
                battle = setState(battle, action, { remaining: remaining - 1 });
            }

            return strike(battle, host, self, action, index);
        },
        onEnd: (battle, host, _self, action) =>
            action.get(battle)?.state.remaining === 0
                ? update(battle, host, removeAttackContribution(id))
                : battle,
    });
}

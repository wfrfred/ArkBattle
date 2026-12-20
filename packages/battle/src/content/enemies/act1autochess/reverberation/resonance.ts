import type { State as BattleState } from "../../../../core/battle/index.js";
import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { install } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { hitCount } from "../../../common/effects/hit-count.js";
import { pulse, type ensemble } from "./ensemble.js";
import type { Parameters } from "./parameters.js";

export function resonance(parameters: Parameters, play: ReturnType<typeof ensemble>) {
    const id = "reverberation/mode";

    function apply(
        battle: BattleState,
        unit: Unit & action.ActionCapability & offense.Offense & locomotion.Locomotion,
        passion: boolean,
    ) {
        return update(
            battle,
            ref(unit),
            compose(
                passion
                    ? action.setSpeedContribution({
                          id,
                          group: null,
                          value: [modifier({ addition: parameters.attackSpeedBonus })],
                      })
                    : action.removeSpeedContribution(id),
                passion
                    ? offense.removeAttackContribution(id)
                    : offense.setAttackContribution({
                          id,
                          group: null,
                          value: [modifier({ multiplier: parameters.attackBonus })],
                      }),
                passion
                    ? locomotion.removeSpeedContribution(id)
                    : locomotion.setSpeedContribution({
                          id,
                          group: null,
                          value: [modifier({ multiplier: parameters.moveSpeedBonus })],
                      }),
            ),
        );
    }

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (
                    hasVitality(self) &&
                    action.hasAction(self) &&
                    offense.hasOffense(self) &&
                    locomotion.hasLocomotion(self)
                ) {
                    const host = ref(self);
                    battle = apply(battle, self, true);
                    battle = install(battle, host, hitCount, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(receiving, {
            id,
            priority: 0,
            invoke(battle, context, pending) {
                const unit = context.request.target.get(battle);
                if (
                    context.type !== "DAMAGE" ||
                    context.request.nature === "LOSS" ||
                    unit?.lifecycle !== "ACTIVE" ||
                    !action.hasAction(unit) ||
                    !offense.hasOffense(unit) ||
                    !locomotion.hasLocomotion(unit) ||
                    !hasSide(unit)
                ) {
                    return { state: battle, value: pending };
                }

                const ability = unit.action.actions.get(play)!;
                const { passion, hits, retaliating } = ability.state;
                const change =
                    hits + 1 >= (passion ? parameters.passionHits : parameters.depressionHits);
                battle = action.setState(battle, ref(ability), {
                    passion: change ? !passion : passion,
                    hits: change ? 0 : hits + 1,
                    retaliating: true,
                });

                if (change) {
                    battle = action.cancelForUnit(
                        battle,
                        ref(unit),
                        "MODE_CHANGED",
                        (_state, context) => context.definition.normalAttack,
                    );

                    if (ref(unit).get(battle)?.lifecycle === "ACTIVE") {
                        battle = apply(battle, unit, !passion);
                    }
                }

                const current = ref(unit).get(battle);
                if (!retaliating && current?.lifecycle === "ACTIVE") {
                    battle = pulse(
                        battle,
                        current,
                        1.6,
                        parameters.retaliationScale,
                        parameters.retaliationRatio,
                    );
                    const latest = ref(ability).get(battle);
                    if (latest !== undefined) {
                        battle = action.setState(battle, ref(ability), {
                            ...latest.state,
                            retaliating: false,
                        });
                    }
                }

                return { state: battle, value: pending };
            },
        });
}

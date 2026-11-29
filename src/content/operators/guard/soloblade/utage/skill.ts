import type { State as BattleState } from "../../../../../core/battle/index.js";
import { applyDamage, type Request } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as blocker from "../../../../../core/unit/capability/blocking/blocker/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { create as attack } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Utage } from "./unit.js";

function resetAttack(
    battle: BattleState,
    host: Ref<Utage>,
    normal: ReturnType<typeof attack>,
): BattleState {
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    return actions.clearCooldown(battle, actions.ref(unit.action.actions.get(normal)!));
}

export function create(
    skill: Parameters["skill"],
    normal: ReturnType<typeof attack>,
): Definition<object, object, Utage> {
    const { id, cost, trigger, durationTicks } = skill;

    return {
        id,
        sp: skill.type === "RECOVER" ? skill.sp : null,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, activation) {
                if (skill.type === "LANDING") {
                    battle = update(
                        battle,
                        host,
                        offense.setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: skill.attackBonus })],
                        }),
                    );
                    const current = host.get(battle);
                    if (current?.lifecycle !== "ACTIVE") {
                        return battle;
                    }

                    const amount = current.vitality.health.hp * skill.hpLossRatio;
                    const request: Request = {
                        source: host,
                        killer: host,
                        target: host,
                        attackType: "NORMAL",
                        applyWay: "NONE",
                        nature: "LOSS",
                        hitRecovery: false,
                        parameters: {
                            type: "TRUE",
                            attack: { power: amount, multiplier: 1, addition: 0 },
                        },
                    };

                    return applyDamage(
                        request,
                        { state: battle, value: { type: "TRUE", amount } },
                        null,
                    ).state;
                }

                battle = update(
                    battle,
                    host,
                    compose(
                        compose(
                            vitality.setContribution("defense", {
                                id,
                                group: null,
                                value: [modifier({ multiplier: skill.defenseBonus })],
                            }),
                            vitality.setContribution("recoveryRatio", {
                                id,
                                group: null,
                                value: [modifier({ addition: skill.recoveryRatio })],
                            }),
                        ),
                        compose(
                            blocker.setCapacityContribution({
                                id,
                                group: null,
                                value: [{ type: "ZERO" }],
                            }),
                            actions.setRestriction({
                                id,
                                group: null,
                                value: {
                                    allows: (_battle, { definition }) =>
                                        !definition.tags.includes(ATTACK_BEHAVIOR),
                                },
                            }),
                        ),
                    ),
                );

                return ref(activation).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, normal)
                    : battle;
            },
            onEnd(battle, host) {
                // End the old mode's attack before returning to the normal mode.
                battle = resetAttack(battle, host, normal);

                return skill.type === "LANDING"
                    ? update(battle, host, offense.removeAttackContribution(id))
                    : update(
                          battle,
                          host,
                          compose(
                              compose(
                                  vitality.removeContribution("defense", id),
                                  vitality.removeContribution("recoveryRatio", id),
                              ),
                              compose(
                                  blocker.removeCapacityContribution(id),
                                  actions.removeRestriction(id),
                              ),
                          ),
                      );
            },
        },
    };
}

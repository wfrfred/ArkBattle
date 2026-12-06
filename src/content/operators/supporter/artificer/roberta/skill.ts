import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skill from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { recharge } from "./summons/machine/supply.js";
import type { Skill } from "./parameters.js";
import type { Roberta } from "./unit.js";

function clearAttackCooldown(battle: BattleState, host: Ref<Roberta>): BattleState {
    const self = host.get(battle);
    if (self?.lifecycle !== "ACTIVE") {
        return battle;
    }
    for (const attack of self.action.actions.values()) {
        if (attack.definition.tags.includes(ATTACK_BEHAVIOR)) {
            battle = action.clearCooldown(battle, ref(attack));
        }
    }

    return battle;
}

function common(parameters: Skill) {
    const { id, sp, cost, durationTicks, defense } = parameters;
    const base = { id, sp, initialize: (battle: BattleState) => ({ state: battle, value: {} }) };
    const activation = {
        trigger: "MANUAL" as const,
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };
    const defenseBonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const removeDefense = vitality.removeContribution("defense", id);

    return { base, activation, defenseBonus, removeDefense };
}

export function createS1(
    parameters: Extract<Skill, { type: "S1" }>,
): skill.Definition<object, object, Roberta> {
    const { id } = parameters;
    const { base, activation, defenseBonus, removeDefense } = common(parameters);

    return {
        ...base,
        activation: {
            ...activation,
            onStart: (battle, host) =>
                update(
                    battle,
                    host,
                    compose(
                        defenseBonus,
                        offense.setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: parameters.attack })],
                        }),
                    ),
                ),
            onEnd: (battle, host) =>
                update(battle, host, compose(removeDefense, offense.removeAttackContribution(id))),
        },
    };
}

export function createS2(
    parameters: Extract<Skill, { type: "S2" }>,
): skill.Definition<object, object, Roberta> {
    const { id } = parameters;
    const { base, activation, defenseBonus, removeDefense } = common(parameters);

    return {
        ...base,
        activation: {
            ...activation,
            onStart(battle, host, active) {
                battle = update(
                    battle,
                    host,
                    compose(
                        defenseBonus,
                        blocker.setCapacityContribution({
                            id,
                            group: null,
                            value: [{ type: "ADD", value: parameters.blockCapacity }],
                        }),
                        action.setRestriction({
                            id,
                            group: null,
                            value: {
                                allows: (_battle, { definition }) =>
                                    !definition.tags.includes(ATTACK_BEHAVIOR),
                            },
                        }),
                    ),
                );

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = action.cancelForUnit(battle, host, id, (_battle, { definition }) =>
                    definition.tags.includes(ATTACK_BEHAVIOR),
                );

                return clearAttackCooldown(battle, host);
            },
            onEnd(battle, host, _self, _skill, end) {
                battle = update(
                    battle,
                    host,
                    compose(
                        removeDefense,
                        blocker.removeCapacityContribution(id),
                        action.removeRestriction(id),
                    ),
                );
                battle = clearAttackCooldown(battle, host);

                return end.type === "FINISHED" && host.get(battle)?.lifecycle === "ACTIVE"
                    ? recharge(battle, host, parameters.recharge)
                    : battle;
            },
        },
    };
}

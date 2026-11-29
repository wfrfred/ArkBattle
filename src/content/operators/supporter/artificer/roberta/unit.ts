import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { Hooks } from "../../../../../core/hook.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skill from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, entered, removing, ref, update } from "../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../melee-attack.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import { endSupply, initializeSupply, recharge } from "./machine.js";
import { operatorId, type Parameters, type Skill } from "./parameters.js";

export type Roberta = Operator & action.ActionCapability<Roberta> & skill.SkillCapability<Roberta>;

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

function ability(parameters: Skill): skill.Definition<object, object, Roberta> {
    const { id, sp, cost, trigger, durationTicks, defense } = parameters;

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host) {
                battle = update(
                    battle,
                    host,
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ multiplier: defense })],
                    }),
                );

                if (parameters.type === "MAKEUP") {
                    return update(
                        battle,
                        host,
                        offense.setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: parameters.attack })],
                        }),
                    );
                }

                battle = update(
                    battle,
                    host,
                    compose(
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

                battle = action.cancelForUnit(battle, host, id, (_battle, { definition }) =>
                    definition.tags.includes(ATTACK_BEHAVIOR),
                );

                return clearAttackCooldown(battle, host);
            },
            onEnd(battle, host, _self, _skill, end) {
                battle = update(battle, host, vitality.removeContribution("defense", id));

                if (parameters.type === "MAKEUP") {
                    return update(battle, host, offense.removeAttackContribution(id));
                }

                battle = update(
                    battle,
                    host,
                    compose(blocker.removeCapacityContribution(id), action.removeRestriction(id)),
                );

                battle = clearAttackCooldown(battle, host);

                return end.type === "FINISHED" && host.get(battle)?.lifecycle === "ACTIVE"
                    ? recharge(battle, host, parameters.recharge)
                    : battle;
            },
        },
    };
}

export function create(parameters: Parameters) {
    const { attributes, machine } = parameters;
    const attack = createMeleeAttack(
        {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 46,
            releaseTicks: 15,
            minScale: 0,
            maxScale: 1,
        },
        (battle, source) => selectNormalMeleeTargets(battle, source, source.range.tiles, 1),
    );

    return {
        ...baseUnit(
            operatorId,
            { profession: "SUPPORTER", subProfession: "ARTIFICER" },
            parameters,
        ),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [attack],
        },
        skill: { definition: ability(parameters.skill) },
        hooks: Hooks.empty()
            .set(entered, {
                id: "roberta/machine-supply",
                priority: 0,
                invoke: (battle, self) => ({
                    state: initializeSupply(battle, ref(self), machine),
                    value: undefined,
                }),
            })
            .set(removing, {
                id: "roberta/end-machine-supply",
                priority: 0,
                invoke: (battle, { unit }) => ({
                    state: endSupply(battle, ref(unit)),
                    value: undefined,
                }),
            }),
    } satisfies Roberta["definition"];
}

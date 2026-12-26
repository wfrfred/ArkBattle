import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { allows } from "../../../../../core/restriction.js";
import { setExecutionState } from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import { swing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Mousse } from "./unit.js";

function scratchBonus(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
): Definition<object, Mousse> {
    const id = skill.id;
    const attack = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier.create({ multiplier: skill.attack })],
    });
    const secondary = skills.setRestriction("recoveryRestrictions", {
        id,
        group: null,
        value: { allows: (_state, { source }) => source !== "ACTION" },
    });
    const remove = skills.removeRestriction("recoveryRestrictions", id);

    return {
        id,
        initialize: () => ({}),
        group: null,
        onEnable: (state, self) => update(state, self.ref.host, compose(attack, secondary)),
        onDisable: (state, self) =>
            update(state, self.ref.host, compose(offense.removeAttackContribution(id), remove)),
    };
}

function scratchDebuff(reduction: number): Definition<object, Unit & offense.Offense> {
    return {
        id: "mousse/scratch-debuff",
        initialize: () => ({}),
        group: {
            id: "frncat_s_1[debuff]",
            type: "DEFAULT",
            priority: -1,
            partition: (state, source) =>
                source === null ? null : (cardForUnit(state, source) ?? source),
        },
        onEnable: (state, self) =>
            update(
                state,
                self.ref.host,
                offense.setAttackContribution({
                    id: `effect/${self.id}/attack`,
                    group: null,
                    value: [modifier.create({ multiplier: reduction })],
                }),
            ),
        onDisable: (state, self) =>
            update(
                state,
                self.ref.host,
                offense.removeAttackContribution(`effect/${self.id}/attack`),
            ),
    };
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    doubleChance: number,
) {
    const base = swing(doubleChance, () => ({ scratch: false }));
    const bonus = scratchBonus(skill);
    const debuff = scratchDebuff(skill.reduction);

    const attack = createPrepared({
        ...base,
        onStart(state, host, swing) {
            state = faceTarget(state, host, swing);
            const unit = host.get(state)!;
            let scratch = false;
            if (allows(state, { self: unit }, unit.skill.activationRestrictions)) {
                const payment = skills.pay(state, host, skills.resolveSpCost(state, unit));
                state = payment.state;
                scratch = payment.value.type === "APPLIED";
            }

            const current = ref(swing).get(state);
            if (current?.lifecycle !== "ACTIVE" || host.get(state)?.lifecycle !== "ACTIVE") {
                return state;
            }

            state = setExecutionState(state, ref(current), {
                ...current.state,
                round: { ...current.state.round, data: { scratch } },
            });

            return scratch
                ? install(state, host, bonus, {
                      source: host,
                      scopes: [ref(current)],
                      resistable: false,
                      durable: false,
                      expiration: { type: "INFINITE" },
                      enabled: true,
                  }).state
                : state;
        },
        output(state, host, swing, action, segmentIndex) {
            const target = swing.state.round.targets[0].get(state);
            if (
                swing.state.round.data.scratch &&
                target?.lifecycle === "ACTIVE" &&
                offense.hasOffense(target)
            ) {
                state = install(state, ref(target), debuff, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "DEADLINE", tick: state.tick + skill.debuffTicks },
                    enabled: true,
                }).state;

                if (
                    ref(swing).get(state)?.lifecycle !== "ACTIVE" ||
                    host.get(state)?.lifecycle !== "ACTIVE"
                ) {
                    return state;
                }
            }

            return base.output(state, host, swing, action, segmentIndex);
        },
    });

    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: null,
    } satisfies skills.Definition<object, object, Mousse>;

    return { attack, skill: definition };
}

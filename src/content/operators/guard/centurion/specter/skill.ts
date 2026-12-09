import { create as modifier } from "../../../../../core/common/modifier.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, setHook, removeHook, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Specter } from "./unit.js";

function attackBonus(skill: Parameters["skill"]) {
    const { id, sp, cost, durationTicks, attack } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attack })],
    });
    const clear = offense.removeAttackContribution(id);
    const activation: skills.ActivationDefinition<object, object, Specter> = {
        trigger: "MANUAL",
        startup: null,
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
        onStart: (battle, host) => update(battle, host, bonus),
        onEnd: (battle, host) => update(battle, host, clear),
    };

    const definition = {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation,
    } satisfies skills.Definition<object, object, Specter>;

    return { definition, bonus, clear };
}
export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return attackBonus(skill).definition;
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const { id, stunTicks } = skill;
    const { definition, bonus, clear } = attackBonus(skill);
    const apply = compose(
        bonus,
        setHook(vitality.lossCommitting, {
            id,
            priority: -10000,
            invoke(battle, context, pending) {
                const unit = context.request.target.get(battle);
                if (unit === undefined) {
                    return { state: battle, value: pending };
                }

                const maxMinusHp = vitality.resolveMaxMinusHp(
                    unit.definition.vitality,
                    unit.vitality,
                );

                return {
                    state: battle,
                    value: {
                        hp: Math.max(1, pending.hp),
                        minusHp: Math.min(pending.minusHp, Math.max(0, maxMinusHp - 1)),
                    },
                };
            },
        }),
    );
    const remove = compose(clear, removeHook(vitality.lossCommitting, id));

    return {
        ...definition,
        activation: {
            ...definition.activation,
            onStart: (battle, host) => update(battle, host, apply),
            onEnd(battle, host) {
                battle = update(battle, host, remove);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? install(battle, host, stun, {
                          source: host,
                          scopes: [],
                          resistable: true,
                          durable: false,
                          expiration: duration(stunTicks),
                          enabled: true,
                      }).state
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Specter>;
}

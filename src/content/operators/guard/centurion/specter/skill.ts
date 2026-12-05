import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, setHook, removeHook, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Specter } from "./unit.js";

export function createSkill(
    skill: Parameters["skill"],
): skills.Definition<object, object, Specter> {
    const { id, sp, cost, durationTicks, attack } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attack })],
    });
    const clear = offense.removeAttackContribution(id);
    const activation: skills.ActivationDefinition<object, object, Specter> = {
        trigger: "MANUAL",
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
        onStart: (battle, host) => update(battle, host, bonus),
        onEnd: (battle, host) => update(battle, host, clear),
    };

    if (skill.type === "S1") {
        return { id, sp, initialize: (state) => ({ state, value: {} }), activation };
    }

    const { stunTicks } = skill;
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
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            onStart: (battle, host) => update(battle, host, apply),
            onEnd(battle, host) {
                battle = update(battle, host, remove);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? install(battle, host, stun, {
                          source: host,
                          scopes: [],
                          resistable: true,
                          expiration: {
                              type: "DURATION",
                              duration: stunTicks,
                              remaining: stunTicks,
                              rate: [],
                          },
                          enabled: true,
                      }).state
                    : battle;
            },
        },
    };
}

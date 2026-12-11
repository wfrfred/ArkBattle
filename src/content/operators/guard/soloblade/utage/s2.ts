import { applyDamage, createRequest } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { update } from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Utage } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const { id } = skill;
    const attack = createAttack("utage/s2-attack", "ARTS");
    const apply = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: skill.attackBonus })],
    });
    const clear = offense.removeAttackContribution(id);

    const definition = {
        id,
        sp: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "PASSIVE",
            startup: null,
            cost: 0,
            requirement: 0,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, apply);
                const current = host.get(battle)!;
                const amount = current.vitality.health.hp * skill.hpLossRatio;
                const request = createRequest({
                    attackHit: null,
                    source: host,
                    target: host,
                    applyWay: "NONE",
                    nature: "LOSS",
                    hitRecovery: false,
                    parameters: {
                        type: "TRUE",
                        attack: { power: amount },
                    },
                });

                battle = applyDamage(
                    request,
                    {
                        state: battle,
                        value: {
                            type: "TRUE",
                            power: amount,
                            formulaAmount: amount,
                            output: { type: "NORMAL", amount },
                        },
                    },
                    null,
                ).state;

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, attack)
                    : battle;
            },
            onEnd: (battle, host) => update(resetAttack(battle, host, normal), host, clear),
        },
    } satisfies Definition<object, object, Utage>;

    return { attack, skill: definition };
}

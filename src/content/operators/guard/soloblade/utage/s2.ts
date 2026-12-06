import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, update } from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Utage } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const { id } = skill;
    const attack = createNormal((battle, host, self) => {
        const target = self.state.round.targets[0].get(battle);
        if (target === undefined || !living(target)) {
            return battle;
        }

        const source = host.get(battle)!;
        const request = createRequest({
            source: host,
            target: ref(target),
            applyWay: "MELEE",
            parameters: {
                type: source.skill.activation?.lifecycle === "ACTIVE" ? "ARTS" : "PHYSICAL",
                attack: { power: offense.resolveAttack(battle, source) },
            },
        });

        return applyDamage(request, calculateDamage(battle, request, null), null).state;
    });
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
            cost: 0,
            requirement: 0,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                battle = update(battle, host, apply);
                const current = host.get(battle)!;
                const amount = current.vitality.health.hp * skill.hpLossRatio;
                const request = createRequest({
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

                return applyDamage(
                    request,
                    { state: battle, value: { type: "TRUE", amount } },
                    null,
                ).state;
            },
            onEnd: (battle, host) => update(resetAttack(battle, host, attack), host, clear),
        },
    } satisfies Definition<object, object, Utage>;

    return { attack, skill: definition };
}

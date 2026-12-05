import { applyDamage, type Request } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as blocker from "../../../../../core/unit/capability/blocking/blocker/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type {
    ActivationDefinition,
    Definition,
} from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { create as attack } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Utage } from "./unit.js";

export function create(
    skill: Parameters["skill"],
    normal: ReturnType<typeof attack>,
): Definition<object, object, Utage> {
    const { id, durationTicks } = skill;
    const cost = skill.type === "S1" ? skill.cost : 0;

    const activation: ActivationDefinition<object, object, Utage> = {
        trigger: skill.type === "S2" ? "PASSIVE" : "MANUAL",
        cost,
        requirement: cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
    };
    if (skill.type === "S2") {
        const apply = offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attackBonus })],
        });
        const clear = offense.removeAttackContribution(id);

        return {
            id,
            sp: null,
            initialize: (battle) => ({ state: battle, value: {} }),
            activation: {
                ...activation,
                onStart(battle, host) {
                    battle = update(battle, host, apply);
                    const current = host.get(battle)!;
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
                },
                onEnd: (battle, host) => update(resetAttack(battle, host, normal), host, clear),
            },
        };
    }

    const apply = compose(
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
            blocker.setCapacityContribution({ id, group: null, value: [{ type: "ZERO" }] }),
            actions.setRestriction({
                id,
                group: null,
                value: {
                    allows: (_battle, { definition }) => !definition.tags.includes(ATTACK_BEHAVIOR),
                },
            }),
        ),
    );
    const clear = compose(
        compose(
            vitality.removeContribution("defense", id),
            vitality.removeContribution("recoveryRatio", id),
        ),
        compose(blocker.removeCapacityContribution(id), actions.removeRestriction(id)),
    );

    return {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            ...activation,
            onStart(battle, host, self) {
                battle = update(battle, host, apply);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, normal)
                    : battle;
            },
            onEnd: (battle, host) => update(resetAttack(battle, host, normal), host, clear),
        },
    };
}

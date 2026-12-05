import {
    clearCooldown,
    cancel as cancelAction,
    ref as actionRef,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import { groundDefaultRangeCandidates } from "../../../common/targeting.js";
import { type AttackHost, type createNormal, type createS2 as createS2Action } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Mudrock } from "./unit.js";

export function createS1({
    id,
    sp,
    cost,
    durationTicks,
    defense,
}: Extract<Parameters["skill"], { type: "S1" }>) {
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, bonus),
            onEnd: (battle, host) => update(battle, host, clear),
        },
    } satisfies SkillDefinition<object, object, Mudrock>;
}

export function createS2(
    { id, range, sp, cost }: Extract<Parameters["skill"], { type: "S2" }>,
    normalAttack: ReturnType<typeof createNormal>,
    action: ReturnType<typeof createS2Action>,
) {
    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts(battle, host) {
                const unit = host.get(battle);

                return (
                    unit !== undefined &&
                    groundDefaultRangeCandidates(battle, unit, range).some(() => true)
                );
            },
            onStart(state, host) {
                const unit = host.get(state);
                if (unit === undefined) {
                    return state;
                }

                const normal = unit.action.actions.get(normalAttack);
                if (normal?.execution != null) {
                    state = cancelAction(state, actionRef(normal.execution), "INTERRUPTED");
                }

                const current = host.get(state);
                if (current?.lifecycle !== "ACTIVE") {
                    return state;
                }

                state = clearCooldown(state, actionRef(current.action.actions.get(normalAttack)!));
                state = clearCooldown(state, actionRef(current.action.actions.get(action)!));

                return state;
            },
        },
    } satisfies SkillDefinition<object, object, ActionCapability & AttackHost>;
}

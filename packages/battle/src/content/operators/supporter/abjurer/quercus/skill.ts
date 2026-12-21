import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update, type Change } from "../../../../../core/unit/index.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import {
    createHealAction,
    createTrackingHeal,
    healOnHit,
    type HealSnapshot,
} from "../../../common/healing.js";
import type { Operator } from "../../../common/unit.js";
import { createRestoreParameters } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Quercus } from "./unit.js";

function mode(
    s: Parameters["skill"],
    normal: { readonly id: string },
    restore: { readonly id: string },
    duration:
        { readonly type: "INFINITE" } | { readonly type: "TIME"; readonly durationTicks: number },
    contribution: Change<Quercus>,
    removal: Change<Quercus>,
    stoppable: boolean,
) {
    const clear = (battle: BattleState, host: Ref<Quercus>, definition: { readonly id: string }) =>
        actions.clearCooldown(battle, ref(host.get(battle)!.action.actions.get(definition.id)!));

    return {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: duration,
            }),
            ...(stoppable
                ? {
                      operations: {
                          STOP: (battle, _host, active) => skills.finish(battle, ref(active)),
                      },
                  }
                : {}),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = update(battle, host, contribution);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, restore)
                    : battle;
            },
            onEnd(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle = update(battle, host, removal);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, normal)
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Quercus>;
}

export function createS1(
    s: Extract<Parameters["skill"], { type: "S1" }>,
    healScale: number,
    normal: { readonly id: string },
) {
    const action = createTrackingHeal(
        createRestoreParameters("projectile_chr_quercu_s1", healScale, 13),
    );
    const definition = mode(
        s,
        normal,
        action,
        { type: "INFINITE" },
        offense.setAttackContribution({
            id: s.id,
            group: null,
            value: [modifier({ multiplier: s.attack })],
        }),
        offense.removeAttackContribution(s.id),
        true,
    );

    return { action, skill: definition };
}

export function createS2(
    s: Extract<Parameters["skill"], { type: "S2" }>,
    healScale: number,
    normal: { readonly id: string },
) {
    const { timing, select, projectile, multiplier } = createRestoreParameters(
        "projectile_chr_quercu_s2",
        healScale,
        25,
    );
    const launch = singleTarget.create<Operator, HealSnapshot>(
        projectile,
        (battle, host, target, snapshot) => {
            const { state, value } = healOnHit(battle, host, target, snapshot, multiplier);
            if (value.type !== "APPLIED" || s.spGain === 0) {
                return state;
            }

            const recipient = target.get(state);

            return recipient !== undefined && skills.hasSkill(recipient)
                ? skills.recover(state, ref(recipient), "EXTERNAL", s.spGain).state
                : state;
        },
    );
    const action = createHealAction<Operator>(timing, select, launch);
    const definition = mode(
        s,
        normal,
        action,
        { type: "TIME", durationTicks: s.durationTicks },
        actions.setSpeedContribution({
            id: s.id,
            group: null,
            value: [modifier({ addition: s.speed })],
        }),
        actions.removeSpeedContribution(s.id),
        false,
    );

    return { action, skill: definition };
}

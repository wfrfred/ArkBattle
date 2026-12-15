import * as rng from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { artsHit, createNormal } from "../attack.js";
import { createRemote, lockedTarget, removeRemotes, type RemoteDrones } from "../remote.js";
import { createNormalVolley, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Kjera } from "./unit.js";

const activeTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 25,
    triggers: [{ type: "RELEASE", offsetTicks: 11 }],
    minScale: 0.1,
    maxScale: null,
} as const;

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const normal = createNormalVolley<RemoteDrones<Kjera>>(parameters);
    const remote = createRemote<Kjera>(
        parameters,
        "projectile_chr_kjera_s2",
        ["projectile_chr_kjera_funnel_s2_1", "projectile_chr_kjera_funnel_s2_2"],
        (battle, host, target, snapshot) => {
            const roll = rng.chance(battle, skill.coldChance);
            battle = roll.value
                ? applyColdForEnemy(roll.state, target, host, skill.coldTicks)
                : roll.state;

            return artsHit(battle, host, target, snapshot);
        },
        (battle, unit, target) => {
            const receiver = lockedTarget(battle, unit, target);

            return receiver !== undefined && targeting.inLayers(["GROUND", "AIR"])(receiver)
                ? receiver
                : undefined;
        },
    );
    const action = createNormal<Kjera, RemoteDrones<Kjera>>(
        remote.initialize,
        (battle, unit, target, action, attackHit) =>
            (unit.skill.activation?.lifecycle === "ACTIVE" ? remote.fire : normal)(
                battle,
                unit,
                target,
                action,
                attackHit,
            ),
        (battle, host) =>
            host.get(battle)!.skill.activation?.lifecycle === "ACTIVE"
                ? activeTiming
                : normalTiming,
    );
    const opening = startup.create("kjera/skill-startup", 15);
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attackBonus })],
    });
    const clear = offense.removeAttackContribution(skill.id);
    const definition: Definition<object, object, Kjera> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = update(battle, host, bonus);

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, action)
                    : battle;
            },
            onEnd(battle, host, active) {
                const current = host.get(battle)?.action.actions.get(action);
                if (current !== undefined) {
                    battle = removeRemotes(battle, current, ref(active));
                }

                return host.get(battle) === undefined
                    ? battle
                    : resetAttack(update(battle, host, clear), host, action);
            },
        },
    };

    return { action, skill: definition, definitions: [action, opening] };
}

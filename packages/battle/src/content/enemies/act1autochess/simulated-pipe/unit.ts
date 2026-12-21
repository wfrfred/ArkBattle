import * as decrease from "../../../../core/battle/resource/hp/decrease.js";
import * as rng from "../../../../core/battle/rng.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, selfBind } from "../../../../core/effects/abnormal/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { invincible, undead } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import {
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, remove, removing } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, initialCooldown, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { attacks, echoes } from "./action.js";
import { enemyIds, stringId, type Parameters } from "./parameters.js";
import { summoning } from "./summon.js";

export type SimulatedPipe = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SimulatedPipe> &
    SkillCapability<SimulatedPipe>;

export type Definition = SimulatedPipe["definition"];

function evasion(threshold: number, chance: number) {
    return receivingEffect(
        "simulated-pipe/dodge",
        null,
        () => ({}),
        0,
        (battle, self, context, pending) => {
            if (
                (context.basis.type !== "PHYSICAL" && context.basis.type !== "ARTS") ||
                hpRatio(self.ref.host.get(battle)!) >= threshold
            ) {
                return { state: battle, value: pending };
            }

            const rolled = rng.chance(battle, chance);

            return {
                state: rolled.state,
                value: rolled.value ? decrease.cancel(pending, "MISS", context.forbidden) : pending,
            };
        },
    );
}

const killStrings = Hooks.empty().set(removing, {
    id: "simulated-pipe/kill-string",
    priority: 0,
    invoke(battle, { unit }) {
        const strings = all(battle)
            .filter(side("ENEMY"))
            .filter((other) => other.definition.id === stringId)
            .map(ref)
            .toArray();

        for (const target of strings) {
            if (target.get(battle)?.lifecycle === "ACTIVE") {
                battle = remove(battle, target, {
                    reason: "DEATH",
                    killer: ref(unit),
                });
            }
        }

        return { state: battle, value: undefined };
    },
});

export function create(parameters: Parameters): Definition {
    const { attack, skill } = attacks(parameters);
    const base = baseUnit(parameters);
    const enhanced = parameters.id === enemyIds[1];
    const passive = effects.composeEffect(
        summoning(parameters),
        enhanced ? [selfBind, blockFree, undead] : [selfBind, blockFree],
    );
    const protection =
        parameters.dodge === null ? null : evasion(parameters.threshold, parameters.dodge);
    const hooks = innateImmunities(parameters.immunities)
        .merge(faceRouteOnEntry)
        .merge(initialCooldown(skill.id, parameters.initialTicks))
        .set(entered, {
            id: "simulated-pipe/passive",
            priority: 0,
            invoke(battle, self) {
                if (hasVitality(self) && hasTargetable(self)) {
                    const host = ref(self);
                    const initial = {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    } as const;
                    battle = effects.install(battle, host, passive, initial).state;
                    battle = protection
                        ? effects.install(battle, host, protection, initial).state
                        : effects.install(battle, host, invincible, initial).state;
                }

                return { state: battle, value: undefined };
            },
        });

    return {
        ...base,
        hooks: parameters.id === stringId ? hooks : hooks.merge(killStrings),
        layer: { type: "GROUND" },
        hitbox:
            parameters.id === stringId
                ? base.hitbox
                : {
                      shape: {
                          type: "BOX",
                          offset: [enhanced ? 1 : 0, 1],
                          halfExtents: [2.475, 1.475],
                      },
                  },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        skill: {
            definition: {
                id: "simulated-pipe/sp",
                activation: null,
                initialize: (state) => ({ state, value: {} }),
                sp: parameters.sp,
            },
        },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: null,
            definitions: [attack, skill],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready =
                    (self.skill.sp?.value ?? 0) >= parameters.cost &&
                    canStart(battle, ref(self.action.actions.get(skill)!)) &&
                    echoes(battle, self).some(() => true);

                return { state: battle, value: [ready ? skill.id : attack.id] };
            },
        },
    };
}

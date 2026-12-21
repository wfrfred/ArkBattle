import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { cancel, receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { composeEffect, install } from "../../../../core/effect/index.js";
import { palsyingImmunity } from "../../../../core/effects/abnormal/index.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { blockable, type Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { entered, ref, remove } from "../../../../core/unit/index.js";
import { innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import type { Parameters } from "./parameters.js";

export type ArmorMissile = Enemy & Blockable & Shiftable & Route & Presence;

const protection = composeEffect(unbalanceImmunity, [palsyingImmunity]);

export function create(parameters: Parameters): ArmorMissile["definition"] {
    const power = parameters.hit;
    const hooks = innateImmunities(parameters.immunities)
        .set(entered, {
            id: "armor-missile/protection",
            priority: 0,
            invoke(battle, self) {
                if (shiftable.hasShiftable(self)) {
                    const host = ref(self);
                    battle = install(battle, host, protection, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(blockable.acquired, {
            id: "armor-missile/intercept",
            priority: 0,
            invoke: (battle, { host }) => ({
                state: remove(battle, host, { reason: "DEATH", killer: host }),
                value: undefined,
            }),
        })
        .set(receiving, {
            id: "armor-missile/check-block",
            priority: 0,
            invoke(battle, context, pending) {
                const { request, forbidden } = context;
                if (
                    pending.type === "CANCELLED" ||
                    context.type !== "DAMAGE" ||
                    request.source === request.target
                ) {
                    return { state: battle, value: pending };
                }

                // Holder 4435 的特殊接收只取消外来流失，普通接收另造自身伤害。
                const result = cancel(pending, "UNSPECIFIED", forbidden);
                if (result.type === "CANCELLED" && context.request.nature !== "LOSS") {
                    const host = request.target;
                    battle = damage.apply({
                        state: battle,
                        request: damage.createRequest({
                            source: host,
                            target: host,
                            attackHit: null,
                            applyWay: "NONE",
                            nature: "LOSS",
                            parameters: { type: "TRUE", attack: { power } },
                        }),
                        value: {
                            basis: { type: "TRUE", power },
                            initial: { type: "FIXED", amount: power },
                        },
                    }).state;
                }

                return { state: battle, value: result };
            },
        });

    return {
        ...baseUnit(parameters),
        hooks,
        layer: { type: "AIR" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}

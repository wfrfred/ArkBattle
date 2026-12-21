import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasAction,
    setState,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";
import { createRelease } from "../../../common/actions/attack.js";
import { reportStart } from "../../../common/actions/timed.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { createBarrel } from "./projectile.js";

interface Mode {
    readonly barrel: "CARRIED" | "READY" | "SPENT";
}

const specialId = "BlockedBoom";

export function carriesBarrel(self: ActionCapability) {
    return (self.action.actions.get(specialId)!.state as Mode).barrel === "CARRIED";
}

export function carryBarrel({ speedScale }: Parameters, special: ReturnType<typeof createSpecial>) {
    const id = "brine-peddler/carry";

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (locomotion.hasLocomotion(self)) {
                    battle = update(
                        battle,
                        ref(self),
                        locomotion.setSpeedContribution({
                            id,
                            group: null,
                            value: [modifier({ finalScaler: speedScale })],
                        }),
                    );
                }

                return { state: battle, value: undefined };
            },
        })
        .set(blockable.acquired, {
            id,
            priority: 0,
            invoke(battle, { host }) {
                const unit = host.get(battle);
                if (
                    unit !== undefined &&
                    unit.blockable.relation !== null &&
                    hasAction(unit) &&
                    locomotion.hasLocomotion(unit)
                ) {
                    const action = unit.action.actions.get(special)!;
                    if (action.state.barrel === "CARRIED") {
                        battle = setState(battle, ref(action), { barrel: "READY" });
                        battle = update(battle, ref(unit), locomotion.removeSpeedContribution(id));
                    }
                }

                return { state: battle, value: undefined };
            },
        });
}

export function createSpecial(parameters: Parameters) {
    const launch = createBarrel(parameters);

    return silenceableAction(
        createRelease<Mode, object, Host>({
            id: specialId,
            normalAttack: false,
            applyWay: "NONE",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
            initialize: (battle) => ({ state: battle, value: { barrel: "CARRIED" } }),
            prepare(battle, _host, action) {
                return {
                    state: battle,
                    value:
                        action.state.barrel === "READY"
                            ? {
                                  data: {},
                                  hitType: null,
                                  timing: {
                                      type: "FIXED",
                                      durationTicks: 44,
                                      triggers: [{ type: "RELEASE", offsetTicks: 21 }],
                                  },
                              }
                            : null,
                };
            },
            onStart(battle, host, self, action) {
                battle = reportStart(battle, host, self);

                return setState(battle, action, { barrel: "SPENT" });
            },
            output(battle, host) {
                const source = host.get(battle)!;
                const tile = World.toTile(source.position);
                const target = selectBlocker(battle, source)[0];
                battle = launch(battle, source, tile);

                if (target === undefined || !canReceiveHp(battle, target)) {
                    return battle;
                }

                return damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: null,
                        applyWay: "NONE",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power: resolveAttack(battle, source),
                                multiplier: parameters.scale,
                            },
                        },
                    }),
                ).state;
            },
        }),
        "BLOCK_START",
    );
}

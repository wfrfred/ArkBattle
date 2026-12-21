import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import { invincible } from "../../../../core/effects/protection/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { launcher, phase, release } from "./action.js";
import { bind } from "./pair.js";
import type { ImpactMachine } from "./unit.js";

export function falldown(multiplier: number) {
    return createRelease<object, object, ImpactMachine>({
        id: "FalldownImpl",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state, host) => ({
            state,
            value:
                phase(host.get(state)!) === "MOVING"
                    ? {
                          data: {},
                          hitType: "PHYSICAL",
                          timing: {
                              type: "FIXED",
                              durationTicks: 90,
                              triggers: [{ type: "RELEASE", offsetTicks: 33 }],
                          },
                      }
                    : null,
        }),
        output(battle, host, self) {
            const source = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(source.position, [
                        { type: "BOX", offset: [0, 0], halfExtents: [0.5, 1.475] },
                    ]),
                );

            for (const target of sort(targets, hatred(battle)).map(ref)) {
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        applyWay: "MELEE",
                        attackHit: roundHit(self.state.round),
                        parameters: {
                            type: "PHYSICAL",
                            attack: { power: resolveAttack(battle, current), multiplier },
                        },
                    }),
                ).state;
            }

            return battle;
        },
        onEnd(battle, host, _self, _action, end) {
            const unit = host.get(battle);
            if (end.type !== "FINISHED" || unit?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = actions.setState(battle, ref(unit.action.actions.get(launcher)!), {
                phase: "STOPPED",
                remainder: 0,
                balance: 0,
            });
            battle = release(battle, host, invincible);

            return host.get(battle)?.lifecycle === "ACTIVE" ? bind(battle, host) : battle;
        },
    });
}

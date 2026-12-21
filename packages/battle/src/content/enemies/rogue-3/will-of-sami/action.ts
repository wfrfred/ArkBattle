import type { State as BattleState } from "../../../../core/battle/index.js";
import * as lifePoints from "../../../../core/battle/life-points.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { contains } from "../../../../core/battlefield/map/map.js";
import { sort } from "../../../../core/common/collection/order.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref, remove } from "../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../common/actions/attack.js";
import { reportStart } from "../../../common/actions/timed.js";
import { hatred } from "../../../common/targeting.js";
import { isMad } from "./madness.js";
import type { Parameters } from "./parameters.js";
import { launchColumn } from "./projectile.js";
import { targets } from "./targeting.js";
import type { WillOfSami } from "./unit.js";

function onMap(battle: BattleState, source: WillOfSami) {
    return targets(battle, source).filter((unit) =>
        contains(battle.battlefield.map, World.toTile(unit.position)),
    );
}

export function createNormal({ columns, madColumns }: Parameters) {
    return createRelease<object, object, WillOfSami>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state, host) => ({
            state,
            value: onMap(state, host.get(state)!).some(() => true)
                ? {
                      data: {},
                      hitType: "PHYSICAL",
                      timing: {
                          type: "SCALED",
                          beginTicks: 0,
                          durationTicks: 90,
                          minScale: 0.1,
                          maxScale: 1,
                          triggers: [{ type: "RELEASE", offsetTicks: 30 }],
                      },
                  }
                : null,
        }),
        onStart: reportStart,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const count = isMad(battle, host) ? madColumns : columns;
            const selected = new Set<number>();

            for (const unit of sort(onMap(battle, source), hatred(battle))) {
                selected.add(World.toTile(unit.position)[0]);

                if (selected.size === count) {
                    break;
                }
            }

            for (const column of selected) {
                battle = launchColumn(battle, source, column, roundHit(self.state.round));
            }

            return battle;
        },
    });
}

export function createDoom({ id, cooldownTicks, multiplier, delta }: Parameters["doom"]) {
    return createRelease<object, object, WillOfSami>({
        id,
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: {
                data: {},
                hitType: "ARTS",
                timing: {
                    type: "FIXED",
                    durationTicks: 80,
                    triggers: [{ type: "RELEASE", offsetTicks: 60 }],
                },
            },
        }),
        onStart: reportStart,
        output(battle, host, self) {
            const victims = sort(targets(battle, host.get(battle)!), hatred(battle)).map(ref);

            for (const target of victims) {
                const owner = host.get(battle);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (canReceiveHp(battle, target)) {
                    battle = damage.deal(
                        battle,
                        damage.createRequest({
                            source: host,
                            target,
                            applyWay: "MELEE",
                            attackHit: roundHit(self.state.round),
                            parameters: {
                                type: "ARTS",
                                attack: { power: resolveAttack(battle, owner), multiplier },
                            },
                        }),
                    ).state;
                }
            }

            return battle;
        },
        onEnd(battle, host, _self, action, end) {
            if (end.type === "CANCELLED") {
                return resetCooldown(battle, action);
            }

            battle = lifePoints.modify(battle, delta);

            return remove(battle, host, { reason: "DEATH", killer: host });
        },
    });
}

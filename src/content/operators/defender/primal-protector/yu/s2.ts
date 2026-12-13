import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as hp from "../../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { HIGH_COST_THRESHOLD } from "../../../../../core/battlefield/navigation/map.js";
import * as navigation from "../../../../../core/battlefield/navigation/query.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as abnormal from "../../../../../core/effects/abnormal/index.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { blockable, blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { hasLocomotion } from "../../../../../core/unit/capability/locomotion/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    hasPresence,
    isPresent,
    appear,
} from "../../../../../core/unit/capability/presence/index.js";
import { pull, shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import {
    canReceiveHp,
    living,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { all, setPosition, update, type Unit } from "../../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../../common/actions/attack.js";
import { shuBlinkImmunity, yuBlinkImmunity } from "../../../../common/effects/blink.js";
import { createAttack } from "./attack.js";
import { createMode, openingTicks } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { Yu } from "./unit.js";

function reachable(battle: BattleState, from: TilePosition, to: TilePosition) {
    const map = battle.battlefield.navigation;
    const start = navigation.effectiveMap(map, "WALK").get(from);
    if (!start?.passable) {
        return false;
    }

    const distance = navigation.distance(map, "WALK", from, to);

    return distance !== null && distance - start.cost < HIGH_COST_THRESHOLD;
}

function offset(draw: number) {
    return draw < 0.5 ? -0.45 + draw * 0.3 : 0.3 + (draw - 0.5) * 0.3;
}

function teleport(battle: BattleState, target: Ref<Unit & Vitality>, tile: TilePosition) {
    const unit = target.get(battle);
    if (
        unit === undefined ||
        !living(unit) ||
        !hasLocomotion(unit) ||
        unit.locomotion.mode !== "WALK" ||
        !isPresent(unit) ||
        abnormal.isSelfBound(battle, target) ||
        abnormal.hasImmunity(battle, target, shuBlinkImmunity) ||
        abnormal.hasImmunity(battle, target, yuBlinkImmunity) ||
        !reachable(battle, World.toTile(unit.position), tile) ||
        abnormal.isTeleportImmune(battle, target)
    ) {
        return battle;
    }

    if (blockable.hasBlockable(unit)) {
        battle = blockable.release(battle, ref(unit));
    }

    const current = target.get(battle);
    if (current === undefined || !living(current) || !isPresent(current)) {
        return battle;
    }

    const x = rng.next(battle);
    const y = rng.next(x.state);
    const position = [tile[0] + offset(x.value), tile[1] + offset(y.value)] as const;
    battle = hasPresence(current)
        ? update(y.state, ref(current), appear(position))
        : update(y.state, target, setPosition(position));

    const landed = target.get(battle);
    if (
        landed !== undefined &&
        shiftable.hasShiftable(landed) &&
        landed.shiftable.unbalance !== null
    ) {
        // Release can start a pull, and removing it can start another.
        for (const previous of landed.shiftable.unbalance.pulls.keys()) {
            battle = pull.remove(battle, previous);
        }
    }

    return battle;
}

const delay = secondsToTicks(0.13);

const delayedTeleport: effects.Definition<object, Unit & Vitality> = {
    id: "yu/teleport",
    group: null,
    initialize: () => ({}),
    onEnd(battle, self, reason) {
        const source = self.source?.get(battle);

        return reason === "EXPIRED" && source?.lifecycle === "ACTIVE" && hasOccupancy(source)
            ? teleport(battle, self.ref.host, source.occupancy.tile)
            : battle;
    },
};

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const attack = createAttack("yu/s2-attack", "ARTS");
    const opening = createRelease<object, ActivationRef, Yu>({
        id: "yu/banquet",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? {
                              data: ref(active),
                              hitType: "ARTS",
                              timing: {
                                  type: "FIXED",
                                  durationTicks: openingTicks,
                                  triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                              },
                          }
                        : null,
            };
        },
        output(battle, host, self) {
            const source = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(skill.range, source.occupancy.direction),
                    ),
                )
                .map(ref);
            const execution = ref(self);

            for (const target of targets) {
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    execution.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = hp.deal(
                    battle,
                    hp.createRequest({
                        source: host,
                        target,
                        attackHit: roundHit(self.state.round),
                        applyWay: "MELEE",
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power: resolveAttack(battle, current),
                                multiplier: skill.scale,
                            },
                        },
                    }),
                ).state;

                if (canReceiveHp(battle, target) && host.get(battle)?.lifecycle === "ACTIVE") {
                    battle = effects.install(battle, target, delayedTeleport, {
                        source: host,
                        scopes: [host],
                        expiration: { type: "DEADLINE", tick: battle.tick + delay },
                        enabled: true,
                        durable: false,
                        resistable: false,
                    }).state;
                }
            }

            return battle;
        },
    });

    return {
        attack,
        ...createMode(skill, normal, attack.id, {
            opening,
            activationOf: (state) => state.round.data,
            bonus: blocker.setCapacityContribution({
                id: skill.id,
                group: null,
                value: [{ type: "ADD", value: skill.block }],
            }),
            clear: blocker.removeCapacityContribution(skill.id),
        }),
    };
}

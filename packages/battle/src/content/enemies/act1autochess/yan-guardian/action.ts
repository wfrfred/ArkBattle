import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import { mode } from "./bond.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & Sided & Offense;

export function targets(
    battle: BattleState,
    source: Unit & Sided,
    radius: number,
    center: WorldPosition = source.position,
) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(center, [{ type: "CIRCLE", offset: [0, 0], radius }]));
}

const launch = singleTarget.create<Host, { power: number; attackHit: damage.AttackHit }>(
    {
        id: "projectile_enemy_acloon",
        speedPerSecond: 10,
        lifetimeTicks: secondsToTicks(10),
    },
    (battle, host, target, shot) => {
        const source = host.get(battle);

        return damage.deal(
            battle,
            damage.createRequest({
                source: source === undefined ? null : host,
                killer: host,
                target,
                attackHit: shot.attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power: source === undefined ? shot.power : resolveAttack(battle, source),
                    },
                },
            }),
        ).state;
    },
);

export function createNormal(parameters: Parameters) {
    return create<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 45,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 19 }],
        },
        select(battle, host) {
            const source = host.get(battle)!;
            const count = mode(source) === 1 ? parameters.targets : 1;

            return {
                state: battle,
                value: topK(
                    targets(battle, source, parameters.rangeRadius),
                    count,
                    hatred(battle),
                ).map(ref),
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const shot = {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(round),
            };

            for (const target of round.targets) {
                battle = launch(battle, host, target, shot);
            }

            return battle;
        },
    });
}

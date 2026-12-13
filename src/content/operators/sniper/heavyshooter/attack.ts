import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import { deal } from "./focus.js";

export type Shooter = Unit & Sided & Offense & Occupancy & Range;

export function candidates(battle: BattleState, self: Shooter, range = resolveRange(self)) {
    return all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(self.position, range));
}

export function targets(battle: BattleState, self: Shooter, range = resolveRange(self)) {
    return topK(candidates(battle, self, range), 1, hatred(battle)).map(ref);
}

export interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export const flight = { speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) };

export function strike(
    battle: BattleState,
    host: Ref<Shooter>,
    target: Ref<Unit & Vitality>,
    shot: Shot,
    attackType: damage.AttackType,
    multiplier: number,
    arcY: number | null,
) {
    const unit = host.get(battle);
    const request = damage.createRequest({
        source: unit === undefined ? null : host,
        target,
        attackType,
        attackHit: shot.attackHit,
        applyWay: "RANGED",
        parameters: {
            type: "PHYSICAL",
            attack: {
                power: unit === undefined ? shot.power : resolveAttack(battle, unit),
                multiplier,
            },
        },
    });

    return deal(battle, request, arcY);
}

export function launcher(id: string, arcY: number | null, scale = 1) {
    return singleTarget.create<Shooter, Shot>({ id, ...flight }, (battle, host, target, shot) =>
        strike(battle, host, target, shot, "NORMAL", scale, arcY),
    );
}

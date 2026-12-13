import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import type { Operator } from "../../../common/unit.js";
import { slow } from "../action.js";

export type Target = Unit & Vitality;

export interface Snapshot {
    readonly attack: number;
    readonly attackHit: damage.AttackHit;
}

export function timing(durationTicks: number, offsetTicks: number): ScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    };
}

export function enemies(battle: State, owner: Operator) {
    return all(battle)
        .filter(targeting.damage(owner)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function inModeRange(battle: State, owner: Operator) {
    return enemies(battle, owner).filter(
        targeting.inRange(owner.position, fromTiles(owner.range.tiles, owner.occupancy.direction)),
    );
}

export function strike(
    battle: State,
    host: Ref<Operator>,
    target: Ref<Target>,
    snapshot: Snapshot,
    slowTicks: number,
    scale: number,
    applyWay: "RANGED" | "NONE",
) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    battle = slow(battle, host.get(battle) ? host : null, target, slowTicks);
    const source = host.get(battle);

    return damage.deal(
        battle,
        damage.createRequest({
            source: source ? host : null,
            target,
            attackHit: snapshot.attackHit,
            applyWay,
            parameters: {
                type: "ARTS",
                attack: {
                    power: source ? resolveAttack(battle, source) : snapshot.attack,
                    multiplier: scale,
                },
            },
        }),
    ).state;
}

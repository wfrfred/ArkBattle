import { secondsToTicks } from "../../../../../core/tick.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { create } from "../../../../../core/common/query.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { hasLayer, resolveType } from "../../../../../core/unit/capability/layer/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates } from "../targeting.js";
import { hitPhysical, ranged, type Snapshot } from "./attack.js";
import { createFlight } from "./flight.js";
import type { Parameters } from "./parameters.js";
import type { Cloudtrail } from "./unit.js";

function multi(battle: BattleState, self: Cloudtrail, groundLimit: number, totalLimit: number) {
    const { inRange, blocked } = candidates(battle, self);
    const blockedTargets = blocked.toArray();
    const blockedRefs = new Set<Ref<Unit>>(blockedTargets.map(ref));
    const candidatesInRange = create(() => blockedTargets.values())
        .concat(() => inRange)
        .distinct(ref)
        .toArray();
    const compare = chain(
        (a: Unit, b: Unit) => Number(blockedRefs.has(ref(b))) - Number(blockedRefs.has(ref(a))),
        hatred(battle),
    );

    const ground = topK(
        candidatesInRange.filter((target) => resolveType(target) === "GROUND"),
        groundLimit,
        compare,
    );
    const air = topK(
        candidatesInRange.filter((target) => resolveType(target) === "AIR"),
        totalLimit,
        compare,
    );

    return topK([...ground, ...air], totalLimit, compare).map(ref);
}

function createImpact(slowTicks: number) {
    if (slowTicks <= 0) {
        return hitPhysical;
    }

    return (
        battle: BattleState,
        host: Ref<Cloudtrail>,
        target: Ref<Unit & Vitality>,
        hit: Snapshot,
    ) => {
        const receiver = target.get(battle);
        if (
            receiver?.lifecycle === "ACTIVE" &&
            hasLayer(receiver) &&
            resolveType(receiver) === "AIR"
        ) {
            battle = install(battle, target, sluggish, {
                source: host.get(battle) === undefined ? null : host,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: duration(slowTicks),
            }).state;
        }

        return hitPhysical(battle, host, target, hit);
    };
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const launchMulti = singleTarget.create<Cloudtrail, Snapshot>(
        { id: "projectile_chr_ctrail_s2", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        createImpact(skill.sluggishTicks),
    );
    const airAttack = ranged(
        "cloudtrail/flight-attack",
        (battle, self) => multi(battle, self, skill.groundLimit, skill.totalLimit),
        launchMulti,
    );

    return createFlight(skill, airAttack, {
        trigger: "MANUAL",
        cost: skill.cost,
        requirement: skill.cost,
    });
}

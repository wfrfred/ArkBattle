import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { projectileAttack } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates } from "../targeting.js";
import { ranged, type Snapshot } from "./attack.js";
import { createFlight } from "./flight.js";
import type { Parameters } from "./parameters.js";
import type { Cloudtrail } from "./unit.js";

function multi(battle: BattleState, self: Cloudtrail, groundLimit: number, totalLimit: number) {
    const { inRange, blocked, blockedRefs } = candidates(battle, self);
    const candidatesInRange = [
        ...blocked,
        ...inRange.filter((target) => !blockedRefs.has(ref(target))),
    ];
    const compareHatred = hatred(battle);
    const compare: typeof compareHatred = (a, b) =>
        Number(blockedRefs.has(ref(b))) - Number(blockedRefs.has(ref(a))) || compareHatred(a, b);

    const ground = topK(
        candidatesInRange.filter((target) => target.layer.type === "GROUND"),
        groundLimit,
        compare,
    );
    const air = topK(
        candidatesInRange.filter((target) => target.layer.type === "AIR"),
        totalLimit,
        compare,
    );

    return topK([...ground, ...air], totalLimit, compare).map(ref);
}

function impact(
    battle: BattleState,
    host: Ref<Cloudtrail>,
    target: Ref<Unit & Vitality>,
    hit: Snapshot,
) {
    const receiver = target.get(battle);
    if (
        hit.slowTicks > 0 &&
        receiver?.lifecycle === "ACTIVE" &&
        hasLayer(receiver) &&
        receiver.layer.type === "AIR"
    ) {
        battle = install(battle, target, sluggish, {
            source: host.get(battle) === undefined ? null : host,
            scopes: [],
            enabled: true,
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + hit.slowTicks },
        }).state;
    }

    return projectileAttack(battle, {
        source: host,
        target,
        type: "PHYSICAL",
        cachedAttack: hit.attack,
    }).state;
}

const multiBolt = createBolt("projectile_chr_ctrail_s2", 10, impact);

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const airAttack = ranged(
        "flight-attack",
        (battle, self) => multi(battle, self, skill.groundLimit, skill.totalLimit),
        multiBolt,
        skill.sluggishTicks,
    );

    return createFlight(skill, airAttack, {
        trigger: "MANUAL",
        cost: skill.cost,
        requirement: skill.cost,
    });
}

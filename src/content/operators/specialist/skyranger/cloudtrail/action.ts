import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as attack, faceTarget } from "../../../../common/actions/attack.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import { blockedMeleeCandidates } from "../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { normalBolt, multiBolt } from "./projectile.js";
import type { Cloudtrail } from "./unit.js";

function candidates(battle: BattleState, self: Cloudtrail) {
    const inRange = rangeDamageCandidates(battle, self, {
        origin: self.position,
        range:
            self.occupancy.direction === null
                ? []
                : fromTiles(self.range.tiles, self.occupancy.direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
    const blocked = blockedMeleeCandidates(battle, self)
        .filter(hasLayer)
        .filter((target) => target.targetable.category === "DEFAULT")
        .toArray();
    const blockedRefs = new Set<Ref<Unit>>(blocked.map(ref));

    return { inRange, blocked, blockedRefs };
}

function single(battle: BattleState, self: Cloudtrail) {
    const { inRange, blocked } = candidates(battle, self);

    return blocked.length > 0 ? [ref(blocked[0]!)] : topK(inRange, 1, hatred(battle)).map(ref);
}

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

function ranged(
    id: string,
    select: (battle: BattleState, self: Cloudtrail) => readonly Ref<Unit>[],
    bolt: typeof normalBolt,
    slowTicks: number,
) {
    return attack<Cloudtrail>({
        id,
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 39,
            triggers: [{ type: "RELEASE", offsetTicks: 16 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({ state: battle, value: select(battle, host.get(battle)!) }),
        onStart: faceTarget,
        output(battle, host, swing) {
            const source = host.get(battle)!;
            const hit = { attack: resolveAttack(battle, source), slowTicks };

            for (const target of swing.state.targets) {
                battle = bolt(battle, host, target, hit);
            }

            return battle;
        },
    });
}

export function create(skill: Parameters["skill"]) {
    return {
        ground: ranged("normal-attack", single, normalBolt, 0),
        flight:
            skill.type === "S1"
                ? ranged("flight-attack", single, normalBolt, 0)
                : ranged(
                      "flight-attack",
                      (battle, self) => multi(battle, self, skill.groundLimit, skill.totalLimit),
                      multiBolt,
                      skill.sluggishTicks,
                  ),
    };
}

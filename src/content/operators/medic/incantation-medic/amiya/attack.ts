import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all } from "../../../../../core/unit/index.js";
import { create, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import type { Amiya } from "./unit.js";

export function candidates(battle: State, source: Amiya) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, resolveRange(source)));
}

interface Snapshot {
    readonly power: number;
    readonly hit: damage.AttackHit;
}

export function rangedAttack(
    id: string,
    projectile: string,
    durationTicks: number,
    release: number,
) {
    const launch = singleTarget.create<Amiya, Snapshot>(
        { id: projectile, speedPerSecond: 10, lifetimeTicks: 300 },
        (battle, host, target, snapshot) => {
            const source = host.get(battle);
            const power = source ? resolveAttack(battle, source) : snapshot.power;
            const request = damage.createRequest({
                source: source ? host : null,
                killer: host,
                target,
                attackHit: snapshot.hit,
                applyWay: "RANGED",
                parameters: { type: "ARTS", attack: { power } },
            });

            return damage.deal(battle, request).state;
        },
    );

    return create<Amiya>({
        id,
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "ARTS",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            minScale: 0.1,
            maxScale: 1,
            durationTicks,
            triggers: [{ type: "RELEASE", offsetTicks: release }],
        },
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: topK(candidates(battle, source), 1, hatred(battle)).map(ref),
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                hit: roundHit(round),
            });
        },
    });
}

export function visionAttack() {
    return create<Amiya>({
        id: "amiya-medic/vision",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        hitType: null,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            minScale: 0.1,
            maxScale: 1,
            durationTicks: 48,
            triggers: [{ type: "RELEASE", offsetTicks: 19 }],
        },
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: topK(candidates(battle, source), 2, hatred(battle)).map(ref),
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            for (const target of round.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    attackHit: roundHit(round),
                    applyWay: "MELEE",
                    parameters: { type: "TRUE", attack: { power: resolveAttack(battle, source) } },
                });
                battle = damage.deal(battle, request).state;
            }

            return battle;
        },
    });
}

import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { resolveDefense } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create, faceTarget, type AttackTiming } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { chargedStrike } from "../../mechanics/charged-strike.js";
import type { Shield } from "./parameters.js";
import { bounce, bullet } from "./projectile.js";

function select(battle: BattleState, source: Unit & Host, radius: number) {
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));

    return topK(candidates, 1, (a, b) => resolveDefense(battle, b) - resolveDefense(battle, a)).map(
        ref,
    );
}

const normal: AttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 73,
    triggers: [{ type: "RELEASE", offsetTicks: 34 }],
    minScale: 0.1,
    maxScale: 1,
};

export function attack(radius: number) {
    return create<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        timing: normal,
        select: (battle, host) => ({
            state: battle,
            value: select(battle, host.get(battle)!, radius),
        }),
        onStart: faceTarget,
        output: bullet(1),
    });
}

export function charged(radius: number, shield: Exclude<Shield, { type: "ARTS" }>) {
    function prepare(timing: AttackTiming) {
        return (battle: BattleState, host: Ref<Unit & Host>) => ({
            state: battle,
            value: {
                targets: select(battle, host.get(battle)!, radius),
                hitType: "PHYSICAL" as const,
                data: {},
                timing,
            },
        });
    }

    const elemental = shield.type === "ELEMENTAL";
    const timing: AttackTiming = {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: elemental ? 90 : 209,
        triggers: elemental
            ? [{ type: "RELEASE", offsetTicks: 51 }]
            : [
                  { type: "RELEASE", offsetTicks: 31 },
                  { type: "OUTPUT", offsetTicks: 46 },
                  ...Array.from({ length: 8 }, (_, i) => ({
                      type: "OUTPUT" as const,
                      offsetTicks: 61 + i * 15,
                  })),
              ],
        minScale: 0.1,
        maxScale: null,
    };

    return chargedStrike(
        shield.strike,
        "RANGED",
        {
            prepare: prepare(normal),
            onStart: faceTarget,
            output: bullet(1),
        },
        {
            prepare: prepare(timing),
            hasTarget: (battle, self) => select(battle, self, radius).length > 0,
            onStart: faceTarget,
            output: elemental ? bounce(shield) : bullet(shield.multiplier),
        },
    );
}

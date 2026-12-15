import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { getRecovery, hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import type { Parameters } from "./parameters.js";
import type { Ebenholz } from "./unit.js";

interface Shot {
    readonly attack: number;
    readonly attackHit: AttackHit;
}

function hit(
    battle: BattleState,
    host: Ref<Ebenholz>,
    target: Ref<Unit & Vitality>,
    shot: Shot,
    multiplier: number,
    type: "ARTS" | "ELEMENTAL",
    attackType: "NORMAL" | "SPLASH",
    applyWay: "NONE" | "RANGED",
) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const source = host.get(battle);
    const power = source ? resolveAttack(battle, source) : shot.attack;

    return damage.deal(
        battle,
        damage.createRequest({
            source: source ? host : null,
            target,
            attackHit: shot.attackHit,
            applyWay,
            attackType,
            parameters: { type, attack: { power, multiplier } },
        }),
    ).state;
}

export function projectile(id: string, scale: number, grace: Parameters["grace"]) {
    return singleTarget.create<Ebenholz, Shot>(
        { id, speedPerSecond: 10, lifetimeTicks: 300 },
        (battle, host, target, shot) => {
            const source = host.get(battle);
            if (grace && source) {
                const other = all(battle)
                    .filter(targeting.damage(source)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["AIR", "GROUND"]))
                    .filter(
                        targeting.inRange(target.get(battle)!.position, [
                            { type: "CIRCLE", offset: [0, 0], radius: grace.radius },
                        ]),
                    )
                    .filter((enemy) => ref(enemy) !== target)
                    .map(ref)
                    .toArray();
                if (other.length === 0) {
                    battle = hit(battle, host, target, shot, grace.solo, "ARTS", "NORMAL", "NONE");
                } else if (grace.splash !== null) {
                    for (const enemy of other) {
                        battle = hit(
                            battle,
                            host,
                            enemy,
                            shot,
                            grace.splash,
                            "ARTS",
                            "SPLASH",
                            "NONE",
                        );
                    }
                }

                const current = target.get(battle);
                if (
                    grace.element !== null &&
                    current &&
                    hasElemental(current) &&
                    getRecovery(current)?.type === "NECROSIS"
                ) {
                    battle = hit(
                        battle,
                        host,
                        target,
                        shot,
                        grace.element,
                        "ELEMENTAL",
                        "NORMAL",
                        "NONE",
                    );
                }
            }

            return hit(battle, host, target, shot, scale, "ARTS", "NORMAL", "RANGED");
        },
    );
}

import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    living,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import type { CorruptedKnight } from "./unit.js";

export function splash(
    battle: BattleState,
    host: Ref<CorruptedKnight>,
    primary: Ref<Unit & Vitality>,
    type: "PHYSICAL" | "ARTS",
    multiplier: number,
    attackHit: damage.AttackHit | null,
) {
    const source = host.get(battle);
    if (!source || !living(source) || !canReceiveHp(battle, primary)) {
        return battle;
    }

    const targets = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(type === "PHYSICAL" ? ["GROUND"] : ["GROUND", "AIR"]))
        .filter(
            targeting.inRange(primary.get(battle)!.position, [
                { type: "BOX", offset: [0, 0], halfExtents: [1.5, 0.5] },
                { type: "BOX", offset: [0, 0], halfExtents: [0.5, 1.5] },
            ]),
        )
        .map(ref)
        .toArray();

    for (const target of targets) {
        const current = host.get(battle);
        if (!current || !living(current)) {
            break;
        }
        if (target === primary || !canReceiveHp(battle, target)) {
            continue;
        }

        battle = damage.deal(
            battle,
            damage.createRequest({
                source: host,
                target,
                attackHit,
                attackType: "SPLASH",
                applyWay: type === "PHYSICAL" ? "MELEE" : "RANGED",
                parameters: { type, attack: { power: resolveAttack(battle, current), multiplier } },
            }),
        ).state;
    }

    return battle;
}

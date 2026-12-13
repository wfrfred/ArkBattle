import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import type { Range } from "../../../../../core/geometry/range.js";
import type { Projectile } from "../../../../../core/projectile/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";

export type Shooter = Unit & Sided & Offense;

export interface Shot {
    readonly source: Ref<Shooter>;
    readonly selectionSource: Shooter;
    readonly power: number;
    readonly attackHit: damage.AttackHit | null;
}

export function snapshot(
    battle: BattleState,
    source: Ref<Shooter>,
    attackHit: damage.AttackHit | null,
): Shot {
    const unit = source.get(battle)!;

    return { source, selectionSource: unit, power: resolveAttack(battle, unit), attackHit };
}

export function explode(
    battle: BattleState,
    self: Projectile<Shot>,
    range: Range,
    type: "PHYSICAL" | "ARTS",
    multiplier: number,
) {
    const { source, selectionSource, power, attackHit } = self.state;
    const targets = all(battle)
        .filter(
            targeting.damage(
                source.get(battle) ?? selectionSource,
                (r) => r === camouflageRestriction,
            )(battle),
        )
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inRange(self.position, range))
        .map(ref);

    for (const target of targets) {
        if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        const current = source.get(battle);
        battle = damage.deal(
            battle,
            damage.createRequest({
                source: current ? source : null,
                killer: source,
                attackHit,
                target,
                applyWay: "RANGED",
                parameters: {
                    type,
                    attack: { power: current ? resolveAttack(battle, current) : power, multiplier },
                },
            }),
        ).state;
    }

    return battle;
}

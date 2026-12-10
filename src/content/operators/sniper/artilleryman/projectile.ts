import type { State as BattleState } from "../../../../core/battle/index.js";
import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import type { Shot } from "../../../common/projectiles/tracking.js";
import { blastTargets } from "./targeting.js";

type Target = Unit & Vitality;

export interface Snapshot<H extends Unit & Sided> {
    readonly selectionSource: H;
    readonly cachedAttack: number;
    readonly attackHit: AttackHit;
}

type ShellState<H extends Unit & Sided> = Shot<H, Target, Snapshot<H>>["state"];

export function splashTargets<H extends Unit & Sided>(
    battle: BattleState,
    { source, target, destination, snapshot }: ShellState<H>,
    radius: number,
) {
    return blastTargets(
        battle,
        source.get(battle) ?? snapshot.selectionSource,
        target.get(battle)?.position ?? destination,
        target,
        canReceiveHp(battle, target),
        radius,
    );
}

export function damageTargets<H extends Unit & Sided>(
    battle: BattleState,
    { source, snapshot }: ShellState<H>,
    targets: readonly Ref<Target>[],
    attack: (battle: BattleState, owner: H) => number,
    multiplier: number,
    beforeImpact?: (battle: BattleState, source: Ref<H>, target: Ref<Target>) => BattleState,
) {
    for (const target of targets) {
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        battle = beforeImpact?.(battle, source, target) ?? battle;

        const owner = source.get(battle);
        const request = damage.createRequest({
            attackHit: snapshot.attackHit,
            source: owner === undefined ? null : source,
            target,
            applyWay: "RANGED",
            parameters: {
                type: "PHYSICAL",
                attack: {
                    power: owner === undefined ? snapshot.cachedAttack : attack(battle, owner),
                    multiplier,
                },
            },
        });
        battle = damage.applyDamage(
            request,
            damage.calculateDamage(battle, request, null),
            null,
        ).state;
    }

    return battle;
}

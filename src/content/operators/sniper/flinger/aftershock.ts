import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type * as projectile from "../../../../core/projectile/index.js";
import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { Type as Layer } from "../../../../core/unit/capability/layer/index.js";
import type { Operator } from "../../common/unit.js";
import { areaTargets } from "./targeting.js";

export interface Aftershocks {
    readonly scale: number;
    readonly count: number;
}

export function resolveAftershocks(trait: Blackboard): Aftershocks {
    const times = trait.find((entry) => entry.key === "attack@times");
    const third = trait.find((entry) => entry.key === "attack@enable_third_attack");
    const total = times?.value ?? (third?.value === 1 ? 3 : 2);
    assertPositiveSafeInteger(total, "flinger attack count");

    return { scale: value(trait, "attack@append_atk_scale"), count: total - 1 };
}

type Target = Unit & Vitality;

export type Attachment = (
    battle: BattleState,
    source: Ref<Operator>,
    target: Ref<Target>,
    hit: AttackHit,
) => BattleState;

export interface Impact {
    readonly source: Ref<Operator>;
    readonly selectionSource: Operator;
    readonly attack: number;
    readonly attackHit: AttackHit;
}

export function splash(
    battle: BattleState,
    self: projectile.Projectile<Impact>,
    radius: number,
    layers: readonly Layer[],
    scale: number,
    attach?: Attachment,
) {
    const { source, selectionSource, attack } = self.state;
    const targets = areaTargets(
        battle,
        source.get(battle) ?? selectionSource,
        self.position,
        radius,
        true,
        layers,
    );

    for (const receiver of targets) {
        if (ref(self).get(battle)?.lifecycle !== self.lifecycle) {
            break;
        }
        if (!canReceiveHp(battle, receiver)) {
            continue;
        }

        battle = attach?.(battle, source, receiver, self.state.attackHit) ?? battle;

        if (ref(self).get(battle)?.lifecycle !== self.lifecycle) {
            break;
        }

        const current = source.get(battle);
        const request = damage.createRequest({
            attackHit: self.state.attackHit,
            source: current === undefined ? null : source,
            target: receiver,
            applyWay: "RANGED",
            parameters: {
                type: "PHYSICAL",
                attack: {
                    power: current === undefined ? attack : resolveAttack(battle, current),
                    multiplier: scale,
                },
            },
        });
        battle = damage.deal(battle, request).state;
    }

    return battle;
}

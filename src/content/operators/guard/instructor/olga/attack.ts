import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { rank } from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Targetable } from "../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { hatred, melee } from "../../../../common/targeting.js";
import type { Olga } from "./unit.js";

type Target = Unit & Targetable & Vitality;

export const eliteEnemy = rank(["ELITE", "BOSS"]);

function targets(battle: BattleState, source: Olga): readonly Ref<Target>[] {
    const eligible = targeting.damage(source)(battle);
    const compare = hatred(battle);
    const preferred = topK(
        blockedUnits(battle, ref(source))
            .filter(eligible)
            .concat(() =>
                all(battle)
                    .filter(eligible)
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND"]))
                    .filter(
                        targeting.inRange(
                            source.position,
                            fromTiles(source.range.tiles, source.occupancy.direction),
                        ),
                    ),
            )
            .distinct(ref)
            .filter(eliteEnemy)
            .map((unit) => ({ unit, attack: hasOffense(unit) ? resolveAttack(battle, unit) : 0 })),
        1,
        (left, right) => right.attack - left.attack || compare(left.unit, right.unit),
    );

    return preferred.length > 0
        ? preferred.map(({ unit }) => ref(unit))
        : melee(battle, source, source.range.tiles, 1);
}

export const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 31,
    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
    minScale: 0.1,
    maxScale: 1,
};

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "MELEE",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle) => ({ state: battle, value: {} }),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Olga, Target>,
    "id" | "normalAttack" | "applyWay" | "period" | "initialize"
>;

type Hit = (battle: BattleState, source: Ref<Olga>, target: Ref<Target>) => BattleState;

export function strike(scale: number, timing: ScaledAttackTiming, onHit?: Hit) {
    return {
        prepare(battle, host) {
            const selected = targets(battle, host.get(battle)!);

            return {
                state: battle,
                value: { hitType: "PHYSICAL", targets: selected, timing, data: {} },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = damage.createRequest({
                attackHit: roundHit(self.state.round),
                source: host,
                target,
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(battle, source), multiplier: scale },
                },
            });
            const calculated = damage.calculateDamage(battle, request, null);
            const result = damage.applyDamage(request, calculated, null);

            return onHit !== undefined &&
                result.value.type === "APPLIED" &&
                calculated.value?.type === "PHYSICAL" &&
                canReceiveHp(result.state, target) &&
                isPresent(target.get(result.state)!)
                ? onHit(result.state, host, target)
                : result.state;
        },
    } satisfies Pick<
        PreparedAttackDefinition<object, object, Olga, Target>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal() {
    return createPrepared({ ...slot, ...strike(1, normalTiming) });
}

export type AttackTarget = Target;

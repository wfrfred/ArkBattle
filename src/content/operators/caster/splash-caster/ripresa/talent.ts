import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    isAlive,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Ripresa } from "./unit.js";

export function createSplashDamage(talent: Parameters["talent"]) {
    const amplify =
        talent === null
            ? (prepared: damage.Prepared | undefined) => prepared
            : (prepared: damage.Prepared | undefined, targetCount: number) =>
                  prepared?.basis.type === "ARTS" && targetCount >= talent.minimumTargets
                      ? {
                            ...prepared,
                            initial: {
                                ...prepared.initial,
                                amount: prepared.initial.amount * talent.scale,
                            },
                        }
                      : prepared;

    return function splashDamage(
        battle: BattleState,
        host: Ref<Ripresa>,
        target: Ref<Unit & Vitality>,
        applyWay: damage.ApplyWay,
        attackScale: number,
        targetCount: number,
        attackHit: AttackHit,
    ): BattleState {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || !isAlive(source) || !canReceiveHp(battle, target)) {
            return battle;
        }

        const request = damage.createRequest({
            attackHit,
            source: host,
            target,
            applyWay,
            parameters: {
                type: "ARTS",
                attack: { power: resolveAttack(battle, source), multiplier: attackScale },
            },
        });
        const prepared = damage.output(damage.formula(battle, request, request.source));

        return damage.apply({ ...prepared, value: amplify(prepared.value, targetCount) }).state;
    };
}

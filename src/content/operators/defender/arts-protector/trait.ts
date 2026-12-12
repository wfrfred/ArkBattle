import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import {
    apply,
    formula,
    output,
    createRequest,
    sourceFormula,
    type AttackType,
} from "../../../../core/battle/resource/hp/damage/index.js";
import { receiving, type ReceivingHook } from "../../../../core/battle/resource/hp/decrease.js";
import type { Ref } from "../../../../core/common/ref.js";
import { ref, removeHook, setHook, type Change, type Unit } from "../../../../core/unit/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { hasSkill } from "../../../../core/unit/capability/skill/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import {
    hasVitality,
    isAlive,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";

const enemySide = side("ENEMY");

const moduleHookId = "arts-protector/module-received";

export function artsDamageWithoutSourceFormula(
    battle: BattleState,
    owner: Ref<Unit>,
    target: Ref<Unit & Vitality>,
    power: number,
    scale: number,
    attackType: AttackType,
    attackHit: AttackHit | null,
): BattleState {
    const request = createRequest({
        attackHit,
        source: owner,
        target,
        applyWay: "NONE",
        attackType,
        parameters: { type: "ARTS", attack: { power, multiplier: scale } },
    });

    const formulated = formula(battle, request, request.source, {
        exclude: [[sourceFormula, null]],
    });

    return apply(output(formulated)).state;
}

function reflectArts(scale: number): ReceivingHook {
    return {
        id: moduleHookId,
        priority: 0,
        invoke(battle, context, pending) {
            if (context.type !== "DAMAGE" || context.request.nature === "LOSS") {
                return { state: battle, value: pending };
            }

            const host = context.request.target.get(battle);
            const source = context.request.source?.get(battle);
            if (
                host?.lifecycle !== "ACTIVE" ||
                !hasOffense(host) ||
                !hasSkill(host) ||
                host.skill.activation?.lifecycle !== "ACTIVE" ||
                source?.lifecycle !== "ACTIVE" ||
                !hasVitality(source) ||
                !isAlive(source) ||
                !enemySide(source)
            ) {
                return { state: battle, value: pending };
            }

            return {
                state: artsDamageWithoutSourceFormula(
                    battle,
                    context.request.target,
                    ref(source),
                    resolveAttack(battle, host),
                    scale,
                    "NORMAL",
                    null,
                ),
                value: pending,
            };
        },
    };
}

export interface ModuleReflection {
    readonly install: Change<Unit & Vitality>;
    readonly remove: Change<Unit & Vitality>;
}

export function createModuleReflection(scale: number | null): ModuleReflection {
    if (scale === null) {
        const unchanged: Change<Unit> = (self) => ({ next: self, settlements: [] });

        return { install: unchanged, remove: unchanged };
    }

    return {
        install: setHook(receiving, reflectArts(scale)),
        remove: removeHook(receiving, moduleHookId),
    };
}

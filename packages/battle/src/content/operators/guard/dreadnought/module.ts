import { blocked, blockerOf } from "../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import { isUndead } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasAction,
    setSpeedContribution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import { blockable, blocker } from "../../../../core/unit/capability/blocking/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";

export function blockedAttack(scale: number): Hooks {
    return Hooks.empty().set(sourceFormula, {
        id: "dreadnought/blocked-attack",
        priority: 0,
        accepts(battle, { request }) {
            const target = request.target.get(battle);

            return (
                request.nature !== "LOSS" &&
                target !== undefined &&
                ((blockable.hasBlockable(target) && blockerOf(battle, ref(target)) !== undefined) ||
                    (blocker.hasBlocker(target) && blocked(battle, ref(target)).length > 0))
            );
        },
        invoke: (battle, _context, current) => ({
            state: battle,
            value: {
                ...current,
                attack: { ...current.attack, multiplier: current.attack.multiplier * scale },
            },
        }),
    });
}

export function resolveRebirth(trait: Blackboard) {
    return {
        maxHpScale: value(trait, "max_hp"),
        speed: value(trait, "attack_speed"),
        recovery: value(trait, "hp_ratio"),
    };
}

export function rebirth(
    { maxHpScale, speed, recovery }: ReturnType<typeof resolveRebirth>,
    priority: number,
    onRevive?: (battle: BattleState, host: Ref<Unit & vitality.Vitality>) => BattleState,
): Hooks {
    const id = "dreadnought/rebirth";
    const revive = compose(
        removeHook(vitality.lossCommitted, id),
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ finalScaler: maxHpScale })],
        }),
        setSpeedContribution({ id, group: null, value: [modifier({ addition: speed })] }),
    );

    function recover(battle: BattleState, host: Ref<Unit & vitality.Vitality & ActionCapability>) {
        battle = update(battle, host, revive);
        const current = host.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const maxHp = vitality.resolveMaxHp(current.definition.vitality, current.vitality);
        battle = vitality.increaseHp(battle, host, maxHp * recovery).state;

        return onRevive?.(battle, host) ?? battle;
    }

    return Hooks.empty().set(vitality.lossCommitting, {
        id,
        priority,
        invoke(battle, { request, received }, pending) {
            const target = request.target.get(battle);
            if (
                pending.hp > 0 ||
                target?.lifecycle !== "ACTIVE" ||
                !hasAction(target) ||
                isUndead(battle, request.target)
            ) {
                return { state: battle, value: pending };
            }

            const host = ref(target);
            const afterLoss = setHook(vitality.lossCommitted, {
                id,
                priority: 0,
                // A nested loss can commit before the loss that consumed the save.
                accepts: (_state, context) =>
                    context.received === received && context.request === request,
                invoke: (battle) => ({ state: recover(battle, host), value: undefined }),
            });
            battle = update(
                battle,
                host,
                compose(removeHook(vitality.lossCommitting, id), afterLoss),
            );
            const limit = vitality.resolveMaxMinusHp(target.definition.vitality, target.vitality);

            return {
                state: battle,
                value: {
                    hp: 1,
                    minusHp:
                        limit > 0
                            ? Math.min(pending.minusHp, Math.max(0, limit - 1))
                            : pending.minusHp,
                },
            };
        },
    });
}

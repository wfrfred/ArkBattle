import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { chance } from "../../../../../core/battle/rng.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    resolveMaxHp,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    faceTarget,
    roundHit,
    type AttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import type { Operator } from "../../../common/unit.js";
import { selectTargets } from "../attack.js";

export const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 75,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 21 }],
};

export const modeAttack = {
    ...normalMeleeSlot,
    hitType: "PHYSICAL" as const,
    onStart: faceTarget,
    select: (battle: BattleState, host: Ref<Operator>) => ({
        state: battle,
        value: selectTargets(battle, host.get(battle)!),
    }),
};

export function healSelf(battle: BattleState, host: Ref<Unit & Vitality>, ratio: number) {
    const self = host.get(battle)!;

    return heal(battle, {
        source: host,
        target: host,
        parameters: {
            power: resolveMaxHp(self.definition.vitality, self.vitality) * ratio,
            multiplier: 1,
        },
    }).state;
}

export function applyStun(
    battle: BattleState,
    source: Ref<Unit>,
    target: Ref<Unit>,
    ticks: number,
) {
    return install(battle, target, stun, {
        source,
        scopes: [],
        expiration: duration(ticks),
        enabled: true,
        resistable: true,
        durable: false,
    }).state;
}

export function stunningStrike(
    ticks: number,
    probability: number | null,
): AttackDefinition<Operator>["output"] {
    return (battle, host, self) => {
        const hit = roundHit(self.state.round);
        const execution = ref(self);

        for (const target of self.state.round.targets) {
            if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            if (hit === "HIT") {
                const roll =
                    probability === null
                        ? { state: battle, value: true }
                        : chance(battle, probability);
                battle = roll.value ? applyStun(roll.state, host, target, ticks) : roll.state;
            }

            const source = host.get(battle);
            if (source?.lifecycle !== "ACTIVE" || execution.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            const request = damage.createRequest({
                source: host,
                target,
                attackHit: hit,
                applyWay: "MELEE",
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
            });
            battle = damage.deal(battle, request).state;
        }

        return battle;
    };
}

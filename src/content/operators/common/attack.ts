import type { State as BattleState } from "../../../core/battle/index.js";
import { createRequest, deal } from "../../../core/battle/resource/hp/damage/index.js";
import { roundToEven } from "../../../core/common/math.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import type { Execution } from "../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import {
    roundHit,
    create,
    faceTarget,
    type AttackDefinition,
    type AttackTiming,
    type AttackTriggerType,
    type SingleAttackTiming,
    type SingleScaledAttackTiming,
    type State as AttackState,
} from "../../common/actions/attack.js";
import { sample } from "../../common/actions/timeline.js";
import type { ActionSlot } from "../../common/actions/timed.js";
import { hasMelee, melee } from "../../common/targeting.js";

export type MeleeDamageType = "PHYSICAL" | "ARTS" | "TRUE";

type MeleeHost = Sided & Occupancy & Blocker & Range;

export const normalMeleeSlot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" },
    applyWay: "MELEE",
    initialize: (battle) => ({ state: battle, value: {} }),
} satisfies ActionSlot<object>;

export function hasMeleeTarget(battle: BattleState, self: Unit & MeleeHost): boolean {
    return hasMelee(battle, self, resolveRange(self));
}

export function createMeleeAttack({
    id,
    damageType,
    timing,
}: {
    id: string;
    damageType: MeleeDamageType;
    timing: SingleAttackTiming;
}) {
    return create<MeleeHost & Offense>({
        id,
        hitType: damageType === "TRUE" ? null : damageType,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;

            return { state: battle, value: melee(battle, source, resolveRange(source), 1) };
        },
        output: meleeOutput(damageType),
    });
}

export function meleeOutput(damageType: MeleeDamageType): AttackDefinition<Offense>["output"] {
    return (battle, host, self) => {
        const target = self.state.round.targets[0];
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const source = host.get(battle)!;
        const request = createRequest({
            attackHit: roundHit(self.state.round),
            source: host,
            target,
            applyWay: "MELEE",
            parameters: { type: damageType, attack: { power: resolveAttack(battle, source) } },
        });

        return deal(battle, request).state;
    };
}

export function strikeTargets(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    self: Execution<AttackState>,
    scale: number,
) {
    const execution = ref(self);

    for (const target of self.state.round.targets) {
        const source = host.get(battle);
        if (execution.get(battle)?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        const request = createRequest({
            attackHit: roundHit(self.state.round),
            source: host,
            target,
            applyWay: "MELEE",
            parameters: {
                type: "PHYSICAL",
                attack: { power: resolveAttack(battle, source), multiplier: scale },
            },
        });
        battle = deal(battle, request).state;
    }

    return battle;
}

export function withFollowUp(
    timing: SingleScaledAttackTiming,
    periodTicks: number,
    type: AttackTriggerType,
    delayTicks: number,
): AttackTiming {
    if (timing.beginTicks !== 0) {
        throw new TypeError("a fixed follow-up requires the release schedule at attack start");
    }

    const animation = sample(timing, periodTicks, 0);
    const first = {
        type: "RELEASE" as const,
        offsetTicks: Math.ceil(animation.schedule![0].atTick),
    };
    const offsetTicks = first.offsetTicks + delayTicks;

    return {
        type: "FIXED",
        durationTicks: Math.max(roundToEven(animation.budgetTicks), offsetTicks),
        triggers:
            type === "RELEASE"
                ? [first, { type: "RELEASE", offsetTicks }]
                : [first, { type: "OUTPUT", offsetTicks }],
    };
}

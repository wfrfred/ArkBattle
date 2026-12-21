import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import type {
    ActionCapability,
    ExecutionRef,
} from "../../../../core/unit/capability/action/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import {
    isAlive,
    canReceiveHp,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    faceTarget,
    roundHit,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { reportAttackImpact } from "../../../common/actions/event.js";
import type { Operator } from "../../common/unit.js";
import { directSplashTargets, selectPrimary } from "./targeting.js";

export interface Round {
    readonly origin: WorldPosition;
}

export const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 87,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: 1,
};

type Target = Ref<Unit & Vitality>;

export function artsHit(
    battle: BattleState,
    host: Ref<Unit & Offense & Vitality>,
    execution: ExecutionRef,
    target: Target,
    scale: number,
    attackHit: damage.AttackHit,
) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !isAlive(source) || !canReceiveHp(battle, target)) {
        return battle;
    }

    const request = damage.createRequest({
        source: host,
        target,
        attackHit,
        applyWay: "MELEE",
        parameters: {
            type: "ARTS",
            attack: { power: resolveAttack(battle, source), multiplier: scale },
        },
    });
    battle = reportAttackImpact(battle, execution, target);

    return damage.deal(battle, request).state;
}

export function directAttack<H extends Operator>(
    timing: ScaledAttackTiming,
    radius: number,
    select: typeof selectPrimary,
    order: "HATRED" | "PRIMARY_FIRST",
    hit: (
        battle: BattleState,
        host: Ref<Unit & ActionCapability & H>,
        execution: ExecutionRef,
        target: Target,
        attackHit: damage.AttackHit,
        count: number,
    ) => BattleState,
): PreparedAttackDefinition<object, Round, H> {
    return {
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (state) => ({ state, value: {} }),
        onStart: faceTarget,
        prepare(battle, host) {
            const targets = select(battle, host.get(battle)!);
            const origin = targets[0]?.get(battle)?.position;

            return {
                state: battle,
                value:
                    origin === undefined
                        ? null
                        : { hitType: "ARTS", targets, timing, data: { origin } },
            };
        },
        output(battle, host, self) {
            const execution = ref(self);
            const round = self.state.round;
            const main = round.targets[0];
            const targets = directSplashTargets(
                battle,
                host.get(battle)!,
                main,
                round.data.origin,
                radius,
            );
            const ordered =
                order === "PRIMARY_FIRST" && targets.includes(main)
                    ? [main, ...targets.filter((target) => target !== main)]
                    : targets;

            for (const target of ordered) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = hit(battle, host, execution, target, roundHit(round), targets.length);
            }

            return battle;
        },
    };
}

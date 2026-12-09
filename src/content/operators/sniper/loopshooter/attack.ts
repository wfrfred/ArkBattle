import type { State as BattleState } from "../../../../core/battle/index.js";
import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import {
    faceTarget,
    roundHit,
    type PreparedAttackDefinition,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import type { Operator } from "../../common/unit.js";
import * as gate from "./gate.js";
import type { Target } from "./projectile.js";
import { eligible, targets } from "./targeting.js";

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
} as const;

export function timing(releaseFrame: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 30,
        minScale: 0.1,
        maxScale: 1,
        triggers: [{ type: "RELEASE", offsetTicks: releaseFrame }],
    };
}

export function behavior<H extends Operator & ActionCapability>(
    attackTiming: SingleScaledAttackTiming,
    launch: (
        battle: BattleState,
        source: Ref<Operator>,
        target: Ref<Target>,
        attackHit: AttackHit,
    ) => BattleState,
    targetPolicy: "LOCKED" | "RESELECT",
) {
    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: gate.available(battle, host)
                    ? {
                          timing: attackTiming,
                          targets: targets(battle, host.get(battle)!),
                          hitType: "PHYSICAL",
                          data: {},
                      }
                    : null,
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            let target = self.state.round.targets[0];
            if (
                targetPolicy === "RESELECT" &&
                !eligible(battle, host.get(battle)!).some((candidate) => ref(candidate) === target)
            ) {
                const [next] = targets(battle, host.get(battle)!);
                if (next === undefined) {
                    return battle;
                }

                target = next;
            }

            return launch(battle, host, target, roundHit(self.state.round));
        },
        hasTarget: (battle: BattleState, self: H) =>
            gate.available(battle, ref(self)) && targets(battle, self).length > 0,
    } satisfies Pick<
        PreparedAttackDefinition<object, object, H>,
        "prepare" | "onStart" | "output"
    > & {
        hasTarget: (battle: BattleState, self: H) => boolean;
    };
}

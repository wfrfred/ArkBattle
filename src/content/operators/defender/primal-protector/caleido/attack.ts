import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import { createRequest, deal } from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { Execution } from "../../../../../core/unit/capability/action/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import {
    faceTarget,
    roundHit,
    type ScaledAttackTiming,
    type State,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Caleido } from "./unit.js";

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 46,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    minScale: 0.1,
    maxScale: 1,
};

export function strike(
    battle: BattleState,
    host: Ref<Caleido>,
    self: Execution<State>,
    scale: number,
    maniaRatio: number,
) {
    const execution = ref(self);

    for (const target of self.state.round.targets) {
        let source = host.get(battle);
        if (execution.get(battle)?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
            break;
        }

        const receiver = maniaRatio === 0 ? undefined : target.get(battle);
        if (receiver?.lifecycle === "ACTIVE" && hasElemental(receiver)) {
            const request: ep.Request = {
                source: host,
                target: ref(receiver),
                attackType: "NONE",
                applyWay: "NONE",
                nature: "DAMAGE",
                parameters: { type: "MANIA", power: resolveAttack(battle, source) * maniaRatio },
            };
            battle = ep.deal(battle, request).state;

            source = host.get(battle);

            if (execution.get(battle)?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
                break;
            }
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

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" as const },
    applyWay: "MELEE" as const,
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
};

export function normalBehavior() {
    return {
        prepare: (battle: BattleState, host: Ref<Caleido>) => {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL" as const,
                    targets: melee(battle, self, resolveRange(self), 1),
                    timing,
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output: (battle: BattleState, host: Ref<Caleido>, self: Execution<State>) =>
            strike(battle, host, self, 1, 0),
    };
}

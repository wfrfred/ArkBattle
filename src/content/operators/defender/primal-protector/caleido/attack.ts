import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import type { Execution } from "../../../../../core/unit/capability/action/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { faceTarget, type State } from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { selectTarget } from "../action.js";
import type { Caleido } from "./unit.js";

export const timing: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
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

    for (const target of self.state.targets) {
        let source = host.get(battle);
        if (execution.get(battle)?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
            break;
        }

        let receiver = target.get(battle);
        if (maniaRatio !== 0 && receiver?.lifecycle === "ACTIVE" && hasElemental(receiver)) {
            const request: ep.Request = {
                source: host,
                target: ref(receiver),
                attackType: "NONE",
                applyWay: "NONE",
                nature: "DAMAGE",
                parameters: { type: "MANIA", power: resolveAttack(battle, source) * maniaRatio },
            };
            battle = ep.applyDamage(request, ep.calculateDamage(battle, request, null), null).state;

            source = host.get(battle);

            if (execution.get(battle)?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
                break;
            }

            receiver = target.get(battle);
        }

        if (receiver === undefined || !living(receiver)) {
            continue;
        }

        const request = createRequest({
            source: host,
            target: ref(receiver),
            applyWay: "MELEE",
            parameters: {
                type: "PHYSICAL",
                attack: { power: resolveAttack(battle, source), multiplier: scale },
            },
        });
        battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
    }

    return battle;
}

export const slot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    period: { type: "ATTACK_SPEED" as const },
    applyWay: "MELEE" as const,
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
};

export function createNormal() {
    return {
        prepare: (battle: BattleState, host: Ref<Caleido>) => ({
            state: battle,
            value: { targets: selectTarget(battle, host.get(battle)!), timing, data: {} },
        }),
        onStart: faceTarget,
        output: (battle: BattleState, host: Ref<Caleido>, self: Execution<State>) =>
            strike(battle, host, self, 1, 0),
    };
}

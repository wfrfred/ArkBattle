import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { isAlive, living } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import {
    faceTarget,
    type State,
    type PreparedDefinition,
} from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { selectTargets } from "../action.js";
import type { Varkis } from "./unit.js";

export const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 36,
    triggers: [{ type: "RELEASE", offsetTicks: 17 }],
    minScale: 0.1,
    maxScale: 1,
};

export const slot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    period: { type: "ATTACK_SPEED" as const },
    applyWay: "MELEE" as const,
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
};

export function strikeTargets(
    battle: BattleState,
    host: Ref<Varkis>,
    self: actions.Execution<State>,
    scale: number,
) {
    const source = host.get(battle)!;
    if (!isAlive(source)) {
        return battle;
    }

    for (const target of self.state.targets) {
        const attacker = host.get(battle);
        if (ref(self).get(battle)?.lifecycle !== "ACTIVE" || attacker?.lifecycle !== "ACTIVE") {
            break;
        }

        const receiver = target.get(battle);
        if (receiver === undefined || !living(receiver)) {
            continue;
        }

        const request = createRequest({
            source: host,
            target: ref(receiver),
            applyWay: "MELEE",
            parameters: {
                type: "PHYSICAL",
                attack: { power: resolveAttack(battle, attacker), multiplier: scale },
            },
        });
        battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
    }

    return battle;
}

export const normal = {
    prepare(battle, host) {
        return {
            state: battle,
            value: {
                targets: selectTargets(battle, host.get(battle)!),
                timing: normalTiming,
                data: {},
            },
        };
    },
    onStart: faceTarget,
    output: (battle, host, self) => strikeTargets(battle, host, self, 1),
} satisfies Pick<PreparedDefinition<object, object, Varkis>, "prepare" | "onStart" | "output">;

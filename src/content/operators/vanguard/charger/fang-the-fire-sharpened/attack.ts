import type { State as BattleState } from "../../../../../core/battle/index.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Execution } from "../../../../../core/unit/capability/action/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { ref } from "../../../../../core/unit/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
    type State,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { FangTheFireSharpened } from "./unit.js";

export const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 10 }],
    minScale: 0.1,
    maxScale: 1,
};

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" as const },
    applyWay: "MELEE" as const,
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
};

export function strikeTargets(
    battle: BattleState,
    host: Ref<FangTheFireSharpened>,
    self: Execution<State>,
    scale: number,
) {
    for (const target of self.state.round.targets) {
        const source = host.get(battle);
        if (ref(self).get(battle)?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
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
        battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
    }

    return battle;
}

export const normal = {
    prepare(battle, host) {
        const source = host.get(battle)!;

        return {
            state: battle,
            value: {
                hitType: "PHYSICAL",
                timing: normalTiming,
                targets: melee(battle, source, resolveRange(source), 1),
                data: {},
            },
        };
    },
    onStart: faceTarget,
    output: (battle, host, self) => strikeTargets(battle, host, self, 1),
} satisfies Pick<
    PreparedAttackDefinition<object, object, FangTheFireSharpened>,
    "prepare" | "onStart" | "output"
>;

export function createNormal() {
    return createPrepared<object, object, FangTheFireSharpened>({ ...slot, ...normal });
}

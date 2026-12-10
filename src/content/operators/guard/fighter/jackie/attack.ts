import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Jackie } from "./unit.js";

export const normalSlot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" },
    applyWay: "MELEE",
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Jackie>,
    "id" | "normalAttack" | "period" | "applyWay" | "initialize"
>;

export function punch(
    scale: number,
    durationTicks: number,
    eligible: (unit: Jackie) => boolean = () => true,
) {
    return {
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const targets = eligible(unit) ? melee(battle, unit, resolveRange(unit), 1) : [];

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    targets,
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        triggers: [{ type: "RELEASE", offsetTicks: 10 }],
                        durationTicks,
                        minScale: 0.1,
                        maxScale: null,
                    },
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output: (state, host, self) => {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(state, target)) {
                return state;
            }

            const source = host.get(state)!;
            const request = createRequest({
                attackHit: roundHit(self.state.round),
                source: host,
                target,
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(state, source), multiplier: scale },
                },
            });

            return applyDamage(request, calculateDamage(state, request, null), null).state;
        },
    } satisfies Pick<
        PreparedAttackDefinition<object, object, Jackie>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal(eligible: (unit: Jackie) => boolean = () => true) {
    return createPrepared<object, object, Jackie>({
        ...normalSlot,
        ...punch(1, 22, eligible),
    });
}

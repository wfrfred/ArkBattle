import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import {
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
} from "../../../../common/actions/attack.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Jackie } from "./unit.js";

export const normalSlot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    period: { type: "ATTACK_SPEED" },
    applyWay: "MELEE",
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Jackie>,
    "id" | "tags" | "period" | "applyWay" | "initialize"
>;

export function punch(
    scale: number,
    durationTicks: number,
    eligible: (unit: Jackie) => boolean = () => true,
) {
    return {
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const targets = eligible(unit)
                ? selectNormalMeleeTargets(battle, unit, unit.range.tiles, 1)
                : [];

            return {
                state: battle,
                value: {
                    targets,
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        triggers: [{ type: "RELEASE", offsetTicks: 10 }],
                        durationTicks,
                        minScale: 0,
                        maxScale: null,
                    },
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output: (state, host, self) => {
            const receiver = self.state.round.targets[0].get(state);
            if (receiver === undefined || !living(receiver)) {
                return state;
            }

            const source = host.get(state)!;
            const request = createRequest({
                source: host,
                target: ref(receiver),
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

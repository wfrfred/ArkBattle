import { deal, createRequest } from "../../../../../core/battle/resource/hp/damage/index.js";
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
import { normalMeleeSlot } from "../../../common/attack.js";
import type { Jackie } from "./unit.js";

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
        output: (battle, host, self) => {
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
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(battle, source), multiplier: scale },
                },
            });

            return deal(battle, request).state;
        },
    } satisfies Pick<
        PreparedAttackDefinition<object, object, Jackie>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal(eligible: (unit: Jackie) => boolean = () => true) {
    return createPrepared<object, object, Jackie>({
        ...normalMeleeSlot,
        ...punch(1, 22, eligible),
    });
}

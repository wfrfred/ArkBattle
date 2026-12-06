import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import {
    createPrepared,
    faceTarget,
    type PreparedDefinition,
} from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Jackie } from "./unit.js";

export const normalSlot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    period: { type: "ATTACK_SPEED" },
    applyWay: "MELEE",
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedDefinition<object, object, Jackie>,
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
                        type: "ATTACK_SPEED",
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
        output: (state, host, self) =>
            normalAttack(state, {
                source: host,
                target: self.state.targets[0],
                applyWay: "MELEE",
                type: "PHYSICAL",
                multiplier: scale,
            }).state,
    } satisfies Pick<PreparedDefinition<object, object, Jackie>, "prepare" | "onStart" | "output">;
}

export function createNormal(eligible: (unit: Jackie) => boolean = () => true) {
    return createPrepared<object, object, Jackie>({
        ...normalSlot,
        ...punch(1, 22, eligible),
    });
}

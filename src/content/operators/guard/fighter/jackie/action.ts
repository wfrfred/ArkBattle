import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import {
    createPrepared,
    faceTarget,
    type PreparedDefinition,
} from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { normalAttack } from "../../../../common/output.js";
import { hasNormalMeleeTarget, selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";

const normalSlot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    period: { type: "ATTACK_SPEED" },
    applyWay: "MELEE",
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedDefinition<object, object, Jackie>,
    "id" | "tags" | "period" | "applyWay" | "initialize"
>;

function punch(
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
            normalAttack(state, host, self.state.targets[0], "MELEE", "PHYSICAL", scale).state,
    } satisfies Pick<PreparedDefinition<object, object, Jackie>, "prepare" | "onStart" | "output">;
}

export function createJab(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Jackie>({
        ...normalSlot,
        skill,
        normal: punch(1, 22),
        enhanced: {
            ...punch(skill.attackScale, 22),
            hasTarget: (battle, unit) => hasNormalMeleeTarget(battle, unit, unit.range.tiles),
        },
    });
}

export function createNormal() {
    return createPrepared<object, object, Jackie>({
        ...normalSlot,
        ...punch(1, 22, (unit) => unit.skill.activation?.lifecycle !== "ACTIVE"),
    });
}

export function createCounter(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    return createPrepared<object, object, Jackie>({
        ...normalSlot,
        id: "strike-back",
        ...punch(skill.attackScale, 20, (unit) => unit.skill.activation?.lifecycle === "ACTIVE"),
    });
}

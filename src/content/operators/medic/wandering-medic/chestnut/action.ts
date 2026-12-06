import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import {
    create as attack,
    createWithState,
    faceTarget,
} from "../../../../common/actions/attack.js";
import { targets } from "../targeting.js";
import * as healing from "./healing.js";
import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

export function normal(parameters: Parameters) {
    return attack<Chestnut>({
        id: "normal-heal",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 70,
            triggers: [{ type: "RELEASE", offsetTicks: 25 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (state, host) => ({
            state,
            value: targets(state, host.get(state)!, host.get(state)!.range.tiles, false),
        }),
        onStart: faceTarget,
        output: (battle, host, execution) =>
            healing.normal(battle, host, execution.state.targets[0], {
                attack: resolveAttack(battle, host.get(battle)!),
                scale: 1,
                ratio: parameters.ratio,
            }),
    });
}

interface Sequence {
    last: Ref<Unit> | null;
    activation: skills.ActivationRef | null;
}

export function focused(
    parameters: Parameters,
    selected: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const focused = (self: Chestnut) => self.skill.activation !== null;

    return createWithState<Sequence, object, Chestnut>({
        id: "normal-heal",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (state) => ({ state, value: { last: null, activation: null } }),
        prepare: (state) => ({ state, value: {} }),
        timing: (battle, host) => {
            const focus = focused(host.get(battle)!);

            return {
                type: "ATTACK_SPEED",
                beginTicks: 0,
                durationTicks: focus ? 30 : 70,
                triggers: [{ type: "RELEASE", offsetTicks: focus ? 19 : 25 }],
                minScale: 0.1,
                maxScale: 1,
            };
        },
        select(battle, host) {
            const self = host.get(battle)!;

            return { state: battle, value: targets(battle, self, self.range.tiles, false) };
        },
        onStart: faceTarget,
        output(battle, host, execution, action) {
            const self = host.get(battle)!;
            const target = execution.state.targets[0];
            const activation = self.skill.activation === null ? null : ref(self.skill.activation);
            const last = action.get(battle)!.state;
            const focus = focused(self);
            const repeat = focus && last.activation === activation && last.last === target;
            battle = actions.setState(battle, action, { last: target, activation });
            let launch = healing.normal;
            if (focus) {
                launch = repeat ? healing.repeat : healing.focus;
            }

            return launch(battle, host, target, {
                attack: resolveAttack(battle, self),
                scale: repeat ? selected.repeatScale : 1,
                ratio: parameters.ratio,
            });
        },
    });
}

import * as rng from "../../../../../core/battle/rng.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { create, type Attack } from "../../../../common/actions/attack.js";
import { candidates, heal, inRange } from "../healing.js";
import { createFlight } from "./flight.js";
import type { Parameters } from "./parameters.js";
import type { Taraxacum } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

export function createS1(skill: Skill, normal: Attack<object, object, Taraxacum>) {
    const attack = create<Taraxacum>({
        id: "taraxacum/s1",
        normalAttack: true,
        applyWay: "NONE",
        period: { type: "ATTACK_SPEED" },
        hitType: null,
        timing: {
            type: "FIXED",
            durationTicks: 0,
            triggers: [{ type: "RELEASE", offsetTicks: 0 }],
        },
        select(battle, host) {
            const source = host.get(battle)!;
            const eligible = candidates(battle, source).filter(inRange(source));
            const [first, ...rest] = eligible;
            if (first === undefined) {
                return { state: battle, value: [] };
            }

            const selected = rng.pick(battle, [first, ...rest]);

            return { state: selected.state, value: [ref(selected.value)] };
        },
        output(battle, host, execution) {
            return heal(
                battle,
                host,
                execution.state.round.targets[0],
                resolveAttack(battle, host.get(battle)!),
                skill.healingScale,
            );
        },
    });

    return createFlight(
        skill,
        normal,
        attack,
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ finalScaler: skill.intervalScale })],
        }),
        actions.removeIntervalContribution(skill.id),
    );
}

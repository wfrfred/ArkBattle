import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as attack from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";

function common(s: Parameters["skill"]) {
    const base = {
        id: s.id,
        sp: s.sp,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
    const activation = {
        trigger: s.trigger,
        requirement: s.cost,
        cost: s.cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "INFINITE" as const } }),
    };

    return { ...base, activation };
}

export function enhanced(
    s: Extract<Parameters["skill"], { type: "S1" }>,
    normal: ReturnType<typeof attack.createNormal>,
) {
    const base = common(s);

    return {
        ...base,
        activation: {
            ...base.activation,
            accepts: (battle, host) => attack.accepts(battle, host, normal),
        },
    } satisfies skills.Definition<object, object, Meteorite>;
}

export function highExplosive(
    s: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof attack.createNormal>,
    cast: ReturnType<typeof attack.createCast>,
) {
    const base = common(s);

    return {
        ...base,
        activation: {
            ...base.activation,

            accepts: (battle, host) => attack.targets(battle, host.get(battle)!, true).length > 0,
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const started = actions.start(battle, ref(source.action.actions.get(cast)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host) {
                const unit = host.get(battle)!;
                const execution = unit.action.actions.get(cast)!.execution;
                if (execution?.lifecycle === "ACTIVE") {
                    battle = actions.cancel(battle, ref(execution), "INTERRUPTED");
                }

                const current = host.get(battle);

                return current?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(current.action.actions.get(normal)!))
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Meteorite>;
}

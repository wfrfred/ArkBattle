import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { damageTargets } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Podenco } from "./unit.js";
import type * as attack from "./action.js";

function common(s: Parameters["skill"]) {
    const base = {
        id: s.id,
        sp: s.sp,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
    const activation = {
        trigger: "MANUAL" as const,
        cost: s.cost,
        requirement: s.cost,
        ignoreRestrictions: [],
    };

    return { ...base, activation };
}

function clear(battle: BattleState, host: Ref<Podenco>, definition: { readonly id: string }) {
    return actions.clearCooldown(battle, ref(host.get(battle)!.action.actions.get(definition.id)!));
}

export function heal(
    s: Extract<Parameters["skill"], { type: "S1" }>,
    normal: { readonly id: string },
    restore: ReturnType<typeof attack.createHeal>,
) {
    const base = common(s);

    return {
        ...base,
        activation: {
            ...base.activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    setAttackContribution({
                        id: s.id,
                        group: null,
                        value: [modifier.create({ multiplier: s.attackBonus })],
                    }),
                );

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, restore)
                    : battle;
            },
            onEnd(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle = update(battle, host, removeAttackContribution(s.id));

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, normal)
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Podenco>;
}

export function spores(
    s: Extract<Parameters["skill"], { type: "S2" }>,
    cast: ReturnType<typeof attack.createCast>,
) {
    const base = common(s);

    return {
        ...base,
        activation: {
            ...base.activation,
            accepts: (battle, host) => damageTargets(battle, host.get(battle)!).length > 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const unit = host.get(battle);
                if (
                    unit?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const started = actions.start(battle, ref(unit.action.actions.get(cast)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host) {
                const action = host.get(battle)!.action.actions.get(cast)!;

                return action.execution?.lifecycle === "ACTIVE"
                    ? actions.cancel(battle, ref(action.execution), "INTERRUPTED")
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Podenco>;
}

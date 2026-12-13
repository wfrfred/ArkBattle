import type { State as BattleState } from "../../../../../core/battle/index.js";
import { dp } from "../../../../../core/battle/deployment/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref } from "../../../../../core/unit/index.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import type { RallyPoint } from "../rally-point.js";
import type { Skill } from "./parameters.js";
import { wolfOf } from "./summons/pack.js";
import type { Vigil } from "./unit.js";

export interface Cast {
    readonly activation: skills.ActivationRef;
    readonly wolf: Ref<RallyPoint>;
}

export function createCast(
    id: string,
    skill: Extract<Skill, { type: "S1" | "S2" }>,
    apply: (battle: BattleState, wolf: Ref<RallyPoint>, owner: Ref<Vigil>) => BattleState,
    ready?: (battle: BattleState, wolf: Ref<RallyPoint>) => boolean,
) {
    function select(battle: BattleState, host: Ref<Vigil>) {
        const wolf = wolfOf(battle, host);

        return wolf && (ready?.(battle, wolf) ?? true) ? wolf : null;
    }

    const cast: actions.Definition<object, Cast, Vigil> = {
        id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;
            const wolf = select(battle, host);

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE" && wolf
                        ? { activation: ref(active), wolf }
                        : null,
            };
        },
        onStart: (battle, host, self) => apply(dp.modify(battle, skill.dp), self.state.wolf, host),
        onTick: (battle, _host, self) =>
            battle.tick >= self.startedAtTick + 30 ? actions.finish(battle, ref(self)) : battle,
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.activation, end),
    };

    const definition: skills.Definition<object, object, Vigil> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => select(battle, host) !== null,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host, self) =>
                paidCast.start(
                    actions.cancelForUnit(battle, host, "CAST"),
                    host,
                    ref(self),
                    cast,
                    "CAST_FAILED",
                ),
            onEnd: (battle, host, self) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.activation,
                    "CAST_ENDED",
                ),
        },
    };

    return { cast, definition };
}

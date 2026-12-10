import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import { all } from "../../../../../../core/unit/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { ref } from "../../../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../../../core/geometry/coordinate.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import {
    createPrepared,
    faceTarget,
    type ScaledAttackTiming,
} from "../../../../../common/actions/attack.js";

import { hatred } from "../../../../../common/targeting.js";
import type { Parameters } from "../parameters.js";
import { spores } from "./spores.js";
import type { Podenco } from "../unit.js";

interface Cast {
    readonly position: WorldPosition;
    readonly activation: skills.ActivationRef;
}

function candidates(battle: BattleState, self: Podenco) {
    return all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(self.position, fromTiles(self.range.tiles, self.occupancy.direction)),
        );
}

function createCast(s: Extract<Parameters["skill"], { type: "S2" }>) {
    const launch = spores(s);
    const timing: ScaledAttackTiming = {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 33,
        triggers: [{ type: "RELEASE", offsetTicks: 21 }],
        minScale: 0.1,
        maxScale: 1,
    };

    return createPrepared<object, Cast, Podenco>({
        id: "podenco/cast-spores",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const self = host.get(battle)!;
            const active = self.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const targets = topK(candidates(battle, self), 1, hatred(battle)).map(ref);
            const position = targets[0]?.get(battle)?.position;

            return {
                state: battle,
                value:
                    position === undefined
                        ? null
                        : {
                              hitType: null,
                              targets,
                              timing,
                              data: { position, activation: ref(active) },
                          },
            };
        },
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], self.state.round.data.position),
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return end.type === "FINISHED"
                ? skills.finish(battle, activation)
                : skills.cancel(battle, activation, end.reason);
        },
    });
}

function sporesSkill(
    s: Extract<Parameters["skill"], { type: "S2" }>,
    cast: ReturnType<typeof createCast>,
) {
    const base = {
        id: s.id,
        sp: s.sp,
        initialize: (state: BattleState) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL" as const,
            startup: null,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
        },
    };

    return {
        ...base,
        activation: {
            ...base.activation,
            accepts: (battle, host) => candidates(battle, host.get(battle)!).some(() => true),
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                const activation = ref(active);
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const unit = host.get(battle);
                if (
                    unit?.lifecycle !== "ACTIVE" ||
                    activation.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const started = actions.start(battle, ref(unit.action.actions.get(cast)!));

                return started.value === null
                    ? skills.cancel(started.state, activation, "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host, active) {
                const execution = host.get(battle)!.action.actions.get(cast)!.execution;

                return execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === ref(active)
                    ? actions.cancel(battle, ref(execution), "INTERRUPTED")
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Podenco>;
}

export function createS2(s: Extract<Parameters["skill"], { type: "S2" }>) {
    const action = createCast(s);

    return { action, skill: sporesSkill(s, action) };
}

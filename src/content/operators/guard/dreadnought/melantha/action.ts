import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { hasNormalMeleeTarget, selectNormalMeleeTargets } from "../../../targeting.js";
import * as output from "../../../../common/output.js";
import { createWithState, faceTarget, type Attack } from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { setState } from "../../../../../core/unit/capability/action/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../../../core/unit/capability/offense/index.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";

export interface State {
    readonly inSession: boolean;
}

export interface AttackParameters {
    readonly range: readonly TilePosition[];
}

type Host = Classification & Occupancy & Blocker & Offense;

const timing: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 15,
    durationTicks: 30,
    releaseTicks: 14,
    minScale: 0,
    maxScale: null,
};

export function hasTarget(
    battle: BattleState,
    self: Unit & Classification & Occupancy & Blocker,
    range: readonly TilePosition[],
): boolean {
    return hasNormalMeleeTarget(battle, self, range);
}

export function create({ range }: AttackParameters): Attack<State, object, Host> {
    return createWithState<State, object, Host>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        initialize: (battle) => ({ state: battle, value: { inSession: false } }),
        prepare: (battle) => ({ state: battle, value: {} }),
        timing: (_battle, _host, self) =>
            self.state.inSession ? { ...timing, beginTicks: 0 } : timing,
        onStart(battle, host, self, action) {
            battle = setState(battle, action, { inSession: true });

            return faceTarget(battle, host, self);
        },
        onEnd: (battle, _host, _self, action, end) =>
            end.type === "CANCELLED" ? setState(battle, action, { inSession: false }) : battle,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        select(battle, source) {
            const self = source.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            return {
                state: battle,
                value: selectNormalMeleeTargets(battle, self, range, 1),
            };
        },
        output: (battle, host, self) =>
            output.normalAttack(battle, host, self.state.targets[0], "MELEE", "PHYSICAL").state,
    });
}

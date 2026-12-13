import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import type { Execution } from "../../../../../core/unit/capability/action/index.js";
import { rank } from "../../../../../core/unit/capability/classification/index.js";
import {
    removeForwardExtendContribution,
    resolveRange,
    setForwardExtendContribution,
    setTiles,
} from "../../../../../core/unit/capability/range/index.js";
import { compose } from "../../../../../core/unit/index.js";
import type {
    ScaledAttackTiming,
    SingleScaledAttackTiming,
    State as AttackState,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { createAttack, dealArts } from "../attack.js";
import type { Viviana } from "./unit.js";

export const elite = rank(["ELITE", "BOSS"]);

export const normalTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 38,
    triggers: [{ type: "RELEASE", offsetTicks: 11 }],
    minScale: 0.1,
    maxScale: null,
};

export function consecutive(timing: SingleScaledAttackTiming, count: 2 | 3): ScaledAttackTiming {
    const [first] = timing.triggers;
    const second = { type: "RELEASE" as const, offsetTicks: first.offsetTicks + 1 };

    return {
        ...timing,
        triggers:
            count === 2
                ? [first, second]
                : [first, second, { type: "RELEASE", offsetTicks: first.offsetTicks + 2 }],
    };
}

const fixedReach = "viviana/fixed-reach";

export function expandedReach(tiles: readonly TilePosition[]) {
    return compose(
        setTiles(tiles),
        setForwardExtendContribution({
            id: fixedReach,
            group: null,
            value: [modifier({ finalScaler: 0 })],
        }),
    );
}

export function normalReach(self: Viviana) {
    return compose(
        setTiles(self.definition.range.tiles),
        removeForwardExtendContribution(fixedReach),
    );
}

export function createNormal() {
    return createAttack("normal-attack", normalTiming);
}

export function reselectAndStrike(
    battle: BattleState,
    host: Ref<Viviana>,
    self: Execution<AttackState>,
    count: number,
    scale: number,
) {
    const unit = host.get(battle)!;
    const targets = melee(battle, unit, resolveRange(unit), count);

    return dealArts(battle, host, self, targets, scale);
}

import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import {
    canReceiveHp,
    isAlive,
    type Vitality,
} from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";
import * as tracking from "./tracking.js";

export type { Parameters } from "./tracking.js";

export function create<H extends Unit & Sided, S extends object>(
    parameters: tracking.Parameters,
    impact: (
        battle: BattleState,
        source: Ref<H>,
        target: Ref<Unit & Vitality>,
        snapshot: S,
    ) => BattleState,
) {
    const launch = tracking.create<H, Unit & Vitality, S>(
        parameters,
        (battle, { source, target, snapshot, reason }) =>
            reason === "ELIMINATED" || !canReceiveHp(battle, target)
                ? battle
                : impact(battle, source, target, snapshot),
    );

    return (
        battle: BattleState,
        host: Ref<H>,
        targetRef: Ref<Unit & Vitality>,
        snapshot: S,
    ): BattleState => {
        const target = targetRef.get(battle);

        return target === undefined || !isAlive(target)
            ? battle
            : launch(battle, host, targetRef, snapshot).state;
    };
}

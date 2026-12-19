import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import {
    canReceiveHp,
    isAlive,
    type Vitality,
} from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { impact } from "./event.js";
import * as tracking from "./tracking.js";

export type { Parameters, TimedParameters } from "./tracking.js";

export function create<H extends Unit & Sided, S extends object>(
    parameters: tracking.Parameters | tracking.TimedParameters,
    onHit: (
        battle: BattleState,
        source: Ref<H>,
        target: Ref<Unit & Vitality>,
        snapshot: S,
    ) => BattleState,
) {
    const launch = tracking.standard<H, Unit & Vitality, S>(parameters, (battle, self, reason) => {
        const { source, target, snapshot } = self.state;

        if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
            return battle;
        }

        battle = impact(battle, self, target);

        return onHit(battle, source, target, snapshot);
    });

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

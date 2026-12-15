import type { State as BattleState } from "../../../core/battle/index.js";
import { assertNonnegativeNumber, assertPositiveSafeInteger } from "../../../core/common/assert.js";
import type { Ref } from "../../../core/common/ref.js";
import { duration, install, type Definition, type Initial } from "../../../core/effect/index.js";
import { fragile } from "../../../core/effects/damage.js";
import { secondsToTicks } from "../../../core/tick.js";
import { canReceiveHp, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { value, type Blackboard } from "../../../data/blackboard.js";

export const exposed: Definition<object, Unit> = {
    id: "enemy/exposed",
    group: { id: "enemy/exposed", type: "DEFAULT", priority: 0 },
    initialize: () => ({}),
};

export function readExposure(board: Blackboard) {
    const durationTicks = secondsToTicks(value(board, "Expose.weak[limit]"));
    const ratio = value(board, "Expose.damage_scale") - 1;
    assertPositiveSafeInteger(durationTicks, "Expose duration ticks");
    assertNonnegativeNumber(ratio, "Expose fragile ratio");

    return { durationTicks, ratio };
}

export type Exposure = ReturnType<typeof readExposure>;

export function createExposure({ ratio, durationTicks }: Exposure) {
    const weakness = fragile("GENERAL", ratio);

    return (battle: BattleState, source: Ref<Unit>, target: Ref<Unit & Vitality>) => {
        const initial: Initial = {
            source,
            scopes: [],
            expiration: duration(durationTicks),
            enabled: true,
            resistable: false,
            durable: false,
        };
        battle = install(battle, target, exposed, initial).state;

        return canReceiveHp(battle, target)
            ? install(battle, target, weakness, initial).state
            : battle;
    };
}

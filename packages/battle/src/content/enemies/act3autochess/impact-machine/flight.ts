import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { untargetableRestriction } from "../../../../core/effects/visibility.js";
import { Tile, World } from "../../../../core/geometry/coordinate.js";
import { nextPeriodicTick, TICKS_PER_SECOND } from "../../../../core/tick.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { sign } from "../../../../core/unit/capability/facing/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { isOperator } from "../arena.js";
import type { ImpactMachine } from "./unit.js";

export interface Flight {
    readonly passed: readonly Ref<Unit>[];
    readonly countAt: number;
    readonly scanAt: number;
    readonly seen: boolean;
    readonly triggerX: number | null;
}

const countInterval = TICKS_PER_SECOND / 4;
const scanInterval = TICKS_PER_SECOND / 2;

export function takeOff(tick: number): Flight {
    return { passed: [], countAt: tick, scanAt: tick, seen: false, triggerX: null };
}

function reached(self: ImpactMachine) {
    const { plan, offset } = self.route.main;

    return (
        plan.destination !== null &&
        Vec2.equal(self.position, Vec2.add(Tile.center(plan.destination.position), offset))
    );
}

export function advance(
    battle: BattleState,
    self: ImpactMachine,
    flight: Flight,
    limit: number,
): Flight | null {
    const { tick } = battle;
    const direction = sign(self.facing.direction);
    const [column, row] = World.toTile(self.position);
    if (flight.triggerX !== null) {
        if (tick < flight.countAt) {
            return flight;
        }

        return direction * (self.position[0] - flight.triggerX) >= 0 || reached(self)
            ? null
            : { ...flight, countAt: nextPeriodicTick(flight.countAt, tick, countInterval) };
    }

    const operators = all(battle)
        .filter(side("ALLY"))
        .filter(isOperator)
        .filter(living)
        .filter(isPresent);
    const rear = targeting.inRange(self.position, [
        { type: "BOX", offset: [-direction * 0.5, 0], halfExtents: [0.45, 1.475] },
    ]);
    const passed = flight.passed.filter((host) => {
        const unit = host.get(battle);

        return unit && living(unit);
    });
    const crossing = operators
        .filter(rear)
        .filter(targeting.damage(self, (rule) => rule === untargetableRestriction)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));

    for (const target of crossing) {
        if (!passed.includes(ref(target))) {
            passed.push(ref(target));
        }
    }

    const countDue = tick >= flight.countAt;
    const scanDue = tick >= flight.scanAt;
    const ahead =
        scanDue &&
        operators.some((target) => {
            const [x, y] = World.toTile(target.position);

            return Math.abs(y - row) <= 1 && direction * (x - column) >= (flight.seen ? 1 : 0);
        });
    const seen = flight.seen || ahead;
    if (scanDue && !seen && reached(self)) {
        return null;
    }

    // 两个执行器各自锁定触发格，经过格心才允许落下。
    if ((countDue && passed.length >= limit) || (scanDue && seen && !ahead)) {
        return direction * (self.position[0] - column) >= 0
            ? null
            : { ...flight, triggerX: column, countAt: tick + countInterval };
    }

    return {
        passed,
        seen,
        triggerX: null,
        countAt: nextPeriodicTick(flight.countAt, tick, countInterval),
        scanAt: nextPeriodicTick(flight.scanAt, tick, scanInterval),
    };
}

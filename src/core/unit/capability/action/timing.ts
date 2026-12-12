import type { Unit } from "../../unit.js";
import * as attribute from "../../attribute.js";
import type { Definition, Period } from "./definition.js";
import { timeRateDefinition, type Action as ActionCapability } from "./capability.js";

export function resolveSpeed(source: Unit & ActionCapability): number {
    return attribute.resolve(source.definition.action.speed, source.action.speed);
}

export function resolveTimeRate(source: Unit & ActionCapability): number {
    return attribute.resolve(timeRateDefinition, source.action.timeRate);
}

export function resolveDeltaRate(
    source: Unit & ActionCapability,
    period: Period,
): number | undefined {
    return period.type === "TIME_RATE" && period.mode === "DELTA"
        ? Math.max(0, resolveTimeRate(source))
        : undefined;
}

export function resolveBaseInterval(source: Unit & ActionCapability): number {
    return attribute.resolve(source.definition.action.interval, source.action.interval);
}

export function resolveAttackPeriod(source: Unit & ActionCapability): number {
    return period(resolveBaseInterval(source), resolveSpeed(source));
}

export function resolvePeriod(
    source: Unit & ActionCapability,
    definition: Pick<Definition, "period">,
): number {
    const { period } = definition;

    switch (period.type) {
        case "FIXED":
            return period.ticks;

        case "TIME_RATE":
            switch (period.mode) {
                case "DELTA":
                    return period.ticks;

                case "PERIOD":
                    return period.ticks / Math.min(4, Math.max(0.03, resolveTimeRate(source)));

                default:
                    throw new TypeError("TIME_RATE requires PERIOD or DELTA mode");
            }

        case "ATTACK_SPEED":
            return resolveAttackPeriod(source);
    }
}

export function period(intervalTicks: number, speed: number): number {
    const periodTicks = intervalTicks * (100 / Math.min(600, Math.max(10, speed)));

    return Math.max(1, periodTicks);
}

import { assertFiniteNumber } from "./common/assert.js";

export const TICKS_PER_SECOND = 30;

export function secondsToTicks(value: number, name = "time"): number {
    assertFiniteNumber(value, name);

    const ticks = value * TICKS_PER_SECOND;
    const nearest = Math.round(ticks);
    const nearInteger =
        nearest !== 0 &&
        Math.abs(ticks - nearest) <= Number.EPSILON * Math.max(1, Math.abs(ticks)) * 4;
    const result = nearInteger ? nearest : Math.ceil(ticks);

    return result === 0 ? 0 : result;
}

export function perSecondToPerTick(value: number): number {
    assertFiniteNumber(value, "rate");

    return value / TICKS_PER_SECOND;
}

export function nextPeriodicTick(
    dueTick: number,
    currentTick: number,
    intervalTicks: number,
): number {
    return currentTick < dueTick
        ? dueTick
        : dueTick + (Math.floor((currentTick - dueTick) / intervalTicks) + 1) * intervalTicks;
}

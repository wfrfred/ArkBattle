import {
    defineContentEvent,
    emitContentEvent,
    type State as BattleState,
} from "../../core/battle/index.js";
import type { Ref } from "../../core/common/ref.js";
import type { Unit } from "../../core/unit/index.js";

const key = Symbol("unit.mode");

interface Mode<H extends Unit> {
    readonly [key]: (battle: BattleState, self: H) => string | null;
}

export function mode<H extends Unit>(read: Mode<H>[typeof key]): Mode<H> {
    return { [key]: read };
}

export function currentMode(battle: BattleState, self: Unit): string | null {
    const definition = self.definition as Unit["definition"] & Partial<Mode<Unit>>;

    return definition[key]?.(battle, self) ?? null;
}

export const modeTransition = defineContentEvent<{
    readonly host: Ref<Unit>;
    readonly mode: string;
}>("mode.transition");

export function reportTransition(
    battle: BattleState,
    host: Ref<Unit>,
    target?: string,
): BattleState {
    const self = host.get(battle);
    const mode = self?.lifecycle === "ACTIVE" && (target ?? currentMode(battle, self));

    return mode ? emitContentEvent(battle, modeTransition, { host, mode }) : battle;
}

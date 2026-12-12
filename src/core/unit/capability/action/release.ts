import type { Ref } from "../../../common/ref.js";
import type { State as BattleState } from "../../../battle/state.js";
import type { ExecutionRef } from "./execution.js";
import type { Unit } from "../../unit.js";
import * as hook from "../../../hook.js";
import type { Action } from "./capability.js";

export interface Context {
    readonly source: Ref<Unit & Action>;
    readonly execution: ExecutionRef;
}

export type CombatHook = hook.Hook<Context, void>;
export type ReleasedHook = CombatHook;

export const combatStarted = hook.key<CombatHook, Unit & Action>("action.combatStarted");
export const beforeRelease = hook.key<CombatHook, Unit & Action>("action.beforeRelease");
export const releaseAttempt = hook.key<CombatHook, Unit & Action>("action.releaseAttempt");
export const released = hook.key<CombatHook, Unit & Action>("action.released");

export const dispatchCombatStarted = dispatcher(combatStarted);
export const dispatchBeforeRelease = dispatcher(beforeRelease);
export const dispatchReleaseAttempt = dispatcher(releaseAttempt);
export const dispatchReleased = dispatcher(released);

function dispatcher(key: hook.Key<CombatHook, Unit & Action>) {
    return (battle: BattleState, execution: ExecutionRef): BattleState => {
        const source = execution.host;

        return hook.dispatch<Context, void>(battle, { source, execution }, undefined, {
            candidates: (current) => source.get(current)?.hooks.get(key) ?? [],
            find: (current, id) => source.get(current)?.hooks.find(key, id),
            stop: (current) =>
                source.get(current)?.lifecycle !== "ACTIVE" ||
                execution.get(current)?.lifecycle !== "ACTIVE",
        }).state;
    };
}

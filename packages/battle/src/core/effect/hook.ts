import type { State as BattleState } from "../battle/state.js";
import { replaceIn } from "../common/object.js";
import type { Ref } from "../common/ref.js";
import { dispatch, key, type Hook } from "../hook.js";
import { available } from "../lifetime/index.js";
import type { Effect } from "./effect.js";
import { canActivate, isInstalling } from "./query.js";

export type StartedHook = Hook<Ref<Effect>, void>;

interface Registration {
    readonly id: string;
    readonly listener: Ref<Effect>;
    readonly hook: StartedHook;
}

export const started = key<Registration, Effect>("effect.started");

export function setStartedHook(
    battle: BattleState,
    listener: Ref<Effect>,
    hook: StartedHook,
): BattleState {
    if (!available(battle, listener)) {
        return battle;
    }

    const hooks = battle.effects
        .hooksForHost(listener.host)
        .set(started, { id: hook.id, listener, hook });

    return replaceIn(battle, ["effects"], battle.effects.setHostHooks(listener.host, hooks));
}

export function removeStartedHook(
    battle: BattleState,
    listener: Ref<Effect>,
    id: string,
): BattleState {
    const hooks = battle.effects.hooksForHost(listener.host);
    if (hooks.find(started, id)?.listener !== listener) {
        return battle;
    }

    return replaceIn(
        battle,
        ["effects"],
        battle.effects.setHostHooks(listener.host, hooks.remove(started, id)),
    );
}

export function dispatchStarted(battle: BattleState, incoming: Ref<Effect>): BattleState {
    const candidates = battle.effects.hooksForHost(incoming.host).get(started);
    if (candidates.length === 0) {
        return battle;
    }

    return dispatch(battle, incoming, undefined, {
        candidates: () => candidates.map((entry) => entry.hook),
        find(current, id) {
            const entry = current.effects.hooksForHost(incoming.host).find(started, id);
            if (entry === undefined || entry.listener === incoming) {
                return undefined;
            }

            const listener = entry.listener.get(current);

            return listener?.lifecycle === "ACTIVE" && canActivate(current, listener)
                ? entry.hook
                : undefined;
        },
        stop: (current) => !isInstalling(current, incoming),
    }).state;
}

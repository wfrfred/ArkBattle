import type { State as BattleState } from "../../../battle/state.js";
import { ref, type Ref } from "../../../common/ref.js";
import * as hooks from "../../../hook.js";
import type { Unit } from "../../unit.js";
import { hasPresence, isPresent, type Presence } from "./capability.js";

export type DisappearedHook = hooks.Hook<Ref<Unit & Presence>, void>;

export const disappeared = hooks.key<DisappearedHook, Presence>("presence.disappeared");

export function dispatchDisappeared(battle: BattleState, previous: Unit, next: Unit): BattleState {
    if (!hasPresence(next) || next.presence.present || !isPresent(previous)) {
        return battle;
    }

    const host = ref(next);

    return hooks.dispatch(battle, host, undefined, {
        candidates: (current) => host.get(current)?.hooks.get(disappeared) ?? [],
        find: (current, id) => host.get(current)?.hooks.find(disappeared, id),
        stop: (current) => host.get(current)?.lifecycle !== "ACTIVE",
    }).state;
}

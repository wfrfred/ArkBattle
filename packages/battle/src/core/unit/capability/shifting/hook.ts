import type { Contact } from "../../../battlefield/collision.js";
import type { State as BattleState } from "../../../battle/state.js";
import type { Ref } from "../../../common/ref.js";
import type { WorldPosition } from "../../../geometry/coordinate.js";
import * as hooks from "../../../hook.js";
import type { Unit } from "../../unit.js";
import type { Shiftable } from "./shiftable.js";
import type { Unbalance, UnbalanceEndReason } from "./unbalance.js";

export interface ForcedMovement {
    readonly unbalance: Ref<Unbalance>;
    readonly from: WorldPosition;
    readonly to: WorldPosition;
    readonly contacts: readonly Contact[];
}

export const forcedMoved = hooks.key<hooks.Hook<ForcedMovement, void>, Unit & Shiftable>(
    "shifting.forcedMoved",
);

export interface UnbalanceEnded {
    readonly unbalance: Ref<Unbalance>;
    readonly reason: UnbalanceEndReason;
}

export const ended = hooks.key<hooks.Hook<UnbalanceEnded, void>, Unit & Shiftable>(
    "shifting.unbalance.ended",
);

export function dispatch<C extends ForcedMovement | UnbalanceEnded>(
    battle: BattleState,
    key: hooks.Key<hooks.Hook<C, void>, Unit & Shiftable>,
    event: C,
): BattleState {
    const { host } = event.unbalance;

    return hooks.dispatch(battle, event, undefined, {
        candidates: (current) => host.get(current)?.hooks.get(key) ?? [],
        find: (current, id) => host.get(current)?.hooks.find(key, id),
    }).state;
}

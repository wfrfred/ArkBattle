import type { State as BattleState } from "../../../core/battle/index.js";
import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import { removeHook, setHook, update } from "../../../core/unit/index.js";

export function dealWithSourceApplied(
    battle: BattleState,
    request: damage.Request,
    hook: damage.AppliedHook,
): BattleState {
    const { source } = request;
    const prepared = damage.output(damage.formula(battle, request, source));
    if (source?.get(prepared.state) === undefined || prepared.value === undefined) {
        return damage.apply(prepared).state;
    }

    const { basis } = prepared.value;
    const state = update(
        prepared.state,
        source,
        setHook(damage.sourceApplied, {
            ...hook,
            // A nested application can reuse the request with a different damage basis.
            accepts: (current, context, value) =>
                context.request === request &&
                context.basis === basis &&
                (hook.accepts?.(current, context, value) ?? true),
        }),
    );
    battle = damage.apply({ ...prepared, state }).state;

    return source.get(battle) === undefined
        ? battle
        : update(battle, source, removeHook(damage.sourceApplied, hook.id));
}

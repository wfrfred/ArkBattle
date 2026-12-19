import * as battlefield from "../battlefield/unit.js";
import { assert } from "../common/assert.js";
import { replaceIn } from "../common/object.js";
import { Vec2 } from "../common/vector.js";
import type { WorldPosition } from "../geometry/coordinate.js";
import type { End, Unit } from "./unit.js";
import * as units from "./query.js";
import { emitCoreEvent } from "../battle/event.js";
import type { State as BattleState } from "../battle/state.js";
import { end as endLifetime, register as registerLifetime } from "../lifetime/operations.js";
import type { Ref } from "../common/ref.js";
import * as observers from "../battle/unit-hook.js";
import { createChange, type Change } from "./change.js";
import { hasSide } from "./capability/classification/side.js";
import { hasLayer, resolveType } from "./capability/layer/capability.js";
import { hasPresence, isPresent } from "./capability/presence/capability.js";
import { dispatchDisappeared } from "./capability/presence/hook.js";
import * as lifecycle from "./hook.js";
import { dispatch } from "../hook.js";

/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters -- Accept capability-bearing object literals while returning only BattleState. */
export function add<U extends Unit>(battle: BattleState, unit: U): BattleState {
    return enter(register(battle, unit), units.ref(unit));
}

export function register(battle: BattleState, unit: Unit): BattleState {
    const next = battlefield.add(battle.battlefield, unit);
    battle = replaceIn(battle, ["battlefield"], next);

    return registerLifetime(battle, units.ref(unit), []);
}

export function enter(battle: BattleState, reference: Ref<Unit>): BattleState {
    const unit = reference.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = emitCoreEvent(battle, {
        type: "UNIT_ENTERED",
        unit: reference,
        position: unit.position,
    });
    battle = observers.dispatch(
        battle,
        observers.entered,
        unit,
        (current) => reference.get(current)?.lifecycle !== "ACTIVE",
    );

    const entered = reference.get(battle);
    if (entered?.lifecycle !== "ACTIVE") {
        return battle;
    }

    return dispatch(battle, entered, undefined, {
        candidates: () => entered.hooks.get(lifecycle.entered),
        find: (current, id) => {
            const self = reference.get(current);

            return self?.lifecycle === "ACTIVE"
                ? self.hooks.find(lifecycle.entered, id)
                : undefined;
        },
    }).state;
}

export function update<U extends Unit>(
    battle: BattleState,
    reference: Ref<U>,
    change: Change<NoInfer<U>>,
): BattleState {
    const self = reference.get(battle);
    if (self === undefined) {
        throw new RangeError(`unknown unit: ${reference.id}`);
    }

    const { next, settlements } = change(self);
    battle = replace(battle, [next]);

    if (hasPresence(next) && hasPresence(self) && self.presence !== next.presence) {
        if (self.presence.present !== next.presence.present) {
            battle = emitCoreEvent(battle, {
                type: next.presence.present ? "UNIT_APPEARED" : "UNIT_DISAPPEARED",
                unit: reference,
                position: next.position,
            });

            if (!next.presence.present) {
                battle = dispatchDisappeared(battle, units.ref(next));
            }
        } else if (next.presence.present) {
            // Only appear writes a fresh present state, including jumps without a prior disappear.
            battle = recordRelocation(battle, self, next.position);
        }
    }

    for (const settle of settlements) {
        battle = settle(battle);
    }

    return battle;
}

export function replace<U extends Unit>(battle: BattleState, updates: readonly U[]): BattleState {
    return replaceIn(battle, ["battlefield"], battlefield.update(battle.battlefield, updates));
}
/* eslint-enable @typescript-eslint/no-unnecessary-type-parameters */

export function setPosition(position: WorldPosition): Change<Unit> {
    assert(Vec2.is(position), "unit position must have two finite coordinates", TypeError);

    return createChange<Unit>((self) =>
        self.lifecycle === "ACTIVE" && !Vec2.equal(self.position, position)
            ? { ...self, position }
            : self,
    );
}

function recordRelocation(battle: BattleState, self: Unit, to: WorldPosition): BattleState {
    return Vec2.equal(self.position, to)
        ? battle
        : emitCoreEvent(battle, {
              type: "UNIT_RELOCATED",
              unit: units.ref(self),
              from: self.position,
              to,
          });
}

export function relocate(
    battle: BattleState,
    reference: Ref<Unit>,
    to: WorldPosition,
): BattleState {
    const self = reference.get(battle);
    if (self?.lifecycle !== "ACTIVE" || !isPresent(self)) {
        return battle;
    }

    return recordRelocation(update(battle, reference, setPosition(to)), self, to);
}

export const config: Unit["config"] = {
    end: {
        dependencyEnd: null,
        prepare: (battle, reference, initial, end) => {
            battle = replace(battle, [{ ...initial, lifecycle: "ENDING" }]);

            return dispatch(battle, { ...end, unit: initial }, undefined, {
                candidates: (current) => reference.get(current)!.hooks.get(lifecycle.removing),
                find: (current, id) => reference.get(current)!.hooks.find(lifecycle.removing, id),
            }).state;
        },
        finalize: (battle, reference, initial, end) => {
            const departing = reference.get(battle)!;
            const entries = departing.hooks.get(lifecycle.removed);
            const departure = { ...end, unit: initial };
            const next = battlefield.remove(battle.battlefield, reference);
            battle = replaceIn(battle, ["battlefield"], next);
            battle = emitCoreEvent(battle, {
                type: "UNIT_REMOVED",
                unit: reference,
                definitionId: departing.definition.id,
                side: hasSide(departing) ? departing.side.value : null,
                layer: hasLayer(departing) ? resolveType(departing) : null,
                position: departing.position,
                reason: end.reason,
            });

            battle = dispatch(battle, departure, undefined, {
                candidates: () => entries,
                find: (_current, id) => entries.find((entry) => entry.id === id),
            }).state;

            return observers.dispatch(battle, observers.removed, departure);
        },
    },
};

export function remove(battle: BattleState, reference: Ref<Unit>, end: End): BattleState {
    return endLifetime(battle, reference, end);
}

export function advance(battle: BattleState): BattleState {
    const candidates = units.all(battle);

    for (const candidate of candidates) {
        const reference = units.ref(candidate);
        const self = reference.get(battle);
        if (self?.lifecycle !== "ACTIVE") {
            continue;
        }

        battle = dispatch(battle, self, undefined, {
            candidates: () => self.hooks.get(lifecycle.tick),
            find: (current, id) => {
                const unit = reference.get(current);

                return unit?.lifecycle === "ACTIVE"
                    ? unit.hooks.find(lifecycle.tick, id)
                    : undefined;
            },
        }).state;
    }

    return battle;
}

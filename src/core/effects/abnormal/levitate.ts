import type { State as BattleState } from "../../battle/state.js";
import { assertNonnegativeSafeInteger } from "../../common/assert.js";
import type { Ref } from "../../common/ref.js";
import { allowsEnable, install, type Definition } from "../../effect/index.js";
import { available, end } from "../../lifetime/index.js";
import type { Restriction } from "../../restriction.js";
import { compose, optional, ref, update, type Change, type Unit } from "../../unit/index.js";
import { blockable } from "../../unit/capability/blocking/index.js";
import * as layer from "../../unit/capability/layer/index.js";
import { shiftable, type Shiftable } from "../../unit/capability/shifting/index.js";
import { controlRestrictions, interruptActions } from "./restrictions.js";

import { immunity, anti } from "./rules.js";

type Host = Unit & layer.Layer & Shiftable;

export const levitateRestriction: Restriction<unknown> = { allows: () => false };

function restrictions(id: string, enabled: boolean): Change<Host> {
    const entry = { id, group: null, value: levitateRestriction };

    return compose(
        controlRestrictions(id, enabled, levitateRestriction),
        compose(
            optional(
                blockable.hasBlockable,
                enabled ? blockable.setRestriction(entry) : blockable.removeRestriction(id),
            ),
            enabled ? shiftable.setRestriction(entry) : shiftable.removeRestriction(id),
        ),
    );
}

export const levitate: Definition<object, Host> = {
    id: "control/levitate",
    group: { id: "control/levitate", type: "UNIQUE" },
    initialize: () => ({}),
    onEnable(battle, self) {
        const host = self.ref.host;
        const reference = ref(self);

        const active = (current: BattleState) => {
            const effect = reference.get(current);

            return (
                effect?.lifecycle === "ACTIVE" &&
                host.get(current)?.lifecycle === "ACTIVE" &&
                available(current, reference) &&
                allowsEnable(current, { self: effect })
            );
        };

        battle = update(
            battle,
            host,
            compose(layer.setType("AIR"), restrictions(`@effect/${self.id}/levitate`, true)),
        );

        if (!active(battle)) {
            return battle;
        }

        const unbalance = host.get(battle)?.shiftable.unbalance;
        if (unbalance?.lifecycle === "ACTIVE") {
            battle = end(battle, ref(unbalance), "RESTRICTED");
        }

        return active(battle) ? interruptActions(battle, host, active) : battle;
    },
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            compose(layer.setType("GROUND"), restrictions(`@effect/${self.id}/levitate`, false)),
        ),
};

export function applyLevitate(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    assertNonnegativeSafeInteger(durationTicks, "levitate duration ticks");

    const unit = target.get(battle);
    if (
        durationTicks === 0 ||
        unit?.lifecycle !== "ACTIVE" ||
        !layer.hasLayer(unit) ||
        unit.layer.type !== "GROUND" ||
        !shiftable.hasShiftable(unit)
    ) {
        return battle;
    }

    const duration =
        shiftable.resolveMassLevel(battle, unit) > 3 ? durationTicks / 2 : durationTicks;

    return install(battle, ref(unit), levitate, {
        source,
        scopes: [],
        resistable: false,
        expiration: { type: "DURATION", duration, remaining: duration, rate: [] },
        enabled: true,
    }).state;
}

export const levitateImmunity = immunity("immunity/levitate", [levitate.id]);

export const levitateAnti = anti("anti/levitate", [levitate.id]);

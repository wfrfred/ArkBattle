import { update as updateUnit } from "../../unit/operations.js";
import type { Definition } from "../../effect/definition.js";
import type { Unit } from "../../unit/unit.js";
import * as action from "../../unit/capability/action/capability.js";
import { hasBlockable } from "../../unit/capability/blocking/blockable/blockable.js";
import { optional } from "../../unit/change.js";
import { ATTACK_BEHAVIOR } from "./restrictions.js";
import { immunity, anti } from "./rules.js";

export const trembleRestriction: action.Restriction = {
    allows: (_battle, { self, definition }) =>
        !definition.tags.includes(ATTACK_BEHAVIOR) ||
        !hasBlockable(self) ||
        self.blockable.relation === null,
};

export const tremble: Definition<object, Unit> = {
    id: "control/tremble",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                action.hasAction,
                action.setRestriction({
                    id: `@effect/${self.id}/tremble`,
                    value: trembleRestriction,
                    group: null,
                }),
            ),
        ),
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(action.hasAction, action.removeRestriction(`@effect/${self.id}/tremble`)),
        ),
};

export const trembleImmunity = immunity("immunity/tremble", [tremble.id]);

export const trembleAnti = anti("anti/tremble", [tremble.id]);

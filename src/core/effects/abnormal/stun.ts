import { update as updateUnit } from "../../unit/operations.js";
import type { Restriction } from "../../restriction.js";
import { containsDefinition, reconcile, type Definition } from "../../effect/index.js";
import type { Unit } from "../../unit/unit.js";
import { controlRestrictions, interruptForEffect } from "./restrictions.js";
import { immunity, anti, purify } from "./rules.js";

export const stunRestriction: Restriction<unknown> = { allows: () => false };

export const stun: Definition<object, Unit> = {
    id: "control/stun",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        const id = `@effect/${self.id}/stun`;
        state = updateUnit(state, self.ref.host, controlRestrictions(id, true, stunRestriction));
        state = reconcile(state, self.ref.host);

        return interruptForEffect(state, self);
    },
    onDisable(state, self) {
        const id = `@effect/${self.id}/stun`;
        state = updateUnit(state, self.ref.host, controlRestrictions(id, false, stunRestriction));

        return reconcile(state, self.ref.host);
    },
};

export const stunImmunity = immunity("immunity/stun", [stun.id]);

export const stunAnti = anti("anti/stun", [stun.id]);

export const stunPurification: Definition<object, Unit> = {
    id: "purification/stun",
    group: null,
    initialize: () => ({}),
    onInstall: (battle, self) =>
        purify(
            battle,
            self.ref.host,
            (effect) => containsDefinition(effect.definition, stun.id),
            () => true,
        ),
};

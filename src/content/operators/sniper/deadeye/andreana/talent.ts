import { initialEffect, type InitialEffect } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { optional } from "../../../../../core/unit/index.js";
import { alliedGroup, removeRosterBonus, setRosterBonus } from "../../../common/roster.js";
import type { Parameters } from "./parameters.js";

function abyssalSpeed(speed: number): Definition<object, null> {
    const id = "andreana/abyssal-intuition";
    const abyssal = alliedGroup("abyssal");

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const registration = `@effect/${self.id}/intuition`;

            return setRosterBonus(battle, registration, abyssal, (key) =>
                optional(
                    actions.hasAction,
                    actions.setSpeedContribution({
                        id: key,
                        group: { id, priority: speed },
                        value: [modifier({ addition: speed })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const registration = `@effect/${self.id}/intuition`;

            return removeRosterBonus(battle, registration, (key) =>
                optional(actions.hasAction, actions.removeSpeedContribution(key)),
            );
        },
    };
}

export function createRosterEffects(parameters: Parameters): readonly InitialEffect[] {
    return parameters.speed === 0
        ? []
        : [
              initialEffect({
                  definition: abyssalSpeed(parameters.speed),
                  resistable: false,
                  durable: false,
                  expiration: { type: "INFINITE" },
                  enabled: true,
              }),
          ];
}

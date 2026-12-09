import {
    containsDefinition,
    type Definition,
    type StackDefinition,
} from "../../effect/definition.js";
import type { Effect, StackEffect } from "../../effect/effect.js";
import type { Unit } from "../../unit/unit.js";
import { frozenForAlly, frozenForEnemy } from "./cold.js";
import { levitate } from "./levitate.js";
import { hasEffectiveEffect } from "./rules.js";
import { silence } from "./silence.js";
import { stun } from "./stun.js";

export type SuppressionControl = "SILENCE" | "STUN" | "FROZEN" | "LEVITATE";

function controlDefinitions(control: SuppressionControl): readonly Effect["definition"][] {
    switch (control) {
        case "SILENCE":
            return [silence];

        case "STUN":
            return [stun];

        case "FROZEN":
            return [frozenForEnemy, frozenForAlly];

        case "LEVITATE":
            return [levitate];
    }
}

export function suppressWhile<S extends object, H extends Unit, Self extends StackEffect<S, H>>(
    definition: StackDefinition<S, H, Self>,
    controls: readonly SuppressionControl[],
): StackDefinition<S, H, Self>;
export function suppressWhile<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: Definition<S, H, Self>,
    controls: readonly SuppressionControl[],
): Definition<S, H, Self>;
export function suppressWhile<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: Definition<S, H, Self>,
    controls: readonly SuppressionControl[],
): Definition<S, H, Self> {
    const mechanisms = controls.flatMap(controlDefinitions);

    if (mechanisms.some((mechanism) => containsDefinition(definition, mechanism.id))) {
        throw new TypeError("an effect cannot be suppressed by its own control");
    }

    return {
        ...definition,
        canEnable: (battle, self) =>
            !mechanisms.some((mechanism) => hasEffectiveEffect(battle, self.ref.host, mechanism)) &&
            (definition.canEnable?.(battle, self) ?? true),
    };
}

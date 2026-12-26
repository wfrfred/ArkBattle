import {
    containsDefinition,
    type BaseDefinition,
    type Definition,
    type StackDefinition,
} from "../../effect/definition.js";
import type { Effect, StackEffect } from "../../effect/effect.js";
import type { Unit } from "../../unit/unit.js";
import { frozenDefinitions } from "./cold/frozen.js";
import { groundBound } from "./ground-bound.js";
import { GROUND_BOUND_ID, LEVITATE_ID, winningLayerControl } from "./layer-control.js";
import { levitate } from "./levitate.js";
import { hasEffectiveEffect } from "./rules.js";
import { silence } from "./silence.js";
import { stun } from "./stun.js";

export type SuppressionControl = "SILENCE" | "STUN" | "FROZEN" | "LEVITATE" | "GROUND_BOUND";

function controlDefinitions(control: SuppressionControl): readonly Effect["definition"][] {
    switch (control) {
        case "SILENCE":
            return [silence];

        case "STUN":
            return [stun];

        case "FROZEN":
            return frozenDefinitions;

        case "LEVITATE":
            return [levitate];

        case "GROUND_BOUND":
            return [groundBound];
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
    definition: BaseDefinition<S, H, Self>,
    controls: readonly SuppressionControl[],
): BaseDefinition<S, H, Self> {
    return suppress(definition, controls);
}

function suppress<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: BaseDefinition<S, H, Self>,
    controls: readonly SuppressionControl[],
): BaseDefinition<S, H, Self> {
    const mechanisms = controls.flatMap(controlDefinitions);

    if (mechanisms.some((mechanism) => containsDefinition(definition, mechanism.id))) {
        throw new TypeError("an effect cannot be suppressed by its own control");
    }

    return {
        ...definition,
        canEnable: (battle, self) =>
            !mechanisms.some((mechanism) => {
                if (mechanism.id === LEVITATE_ID || mechanism.id === GROUND_BOUND_ID) {
                    const host = self.ref.host.get(battle);

                    return host !== undefined && winningLayerControl(host, mechanism.id);
                }

                return hasEffectiveEffect(battle, self.ref.host, mechanism);
            }) &&
            (definition.canEnable?.(battle, self) ?? true),
    };
}

export function silenceable<S extends object, H extends Unit, Self extends StackEffect<S, H>>(
    definition: StackDefinition<S, H, Self>,
): StackDefinition<S, H, Self>;
export function silenceable<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: Definition<S, H, Self>,
): Definition<S, H, Self>;
export function silenceable<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: BaseDefinition<S, H, Self>,
): BaseDefinition<S, H, Self> {
    return suppress(definition, ["SILENCE"]);
}

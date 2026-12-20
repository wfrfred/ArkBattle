import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { mode } from "../../../common/mode.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { combat } from "./action.js";
import { isReborn } from "./clear-sp.js";
import type { Parameters } from "./parameters.js";
import { talents } from "./talent.js";

export type Degenbrecher = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<Degenbrecher>;

export type Definition = Degenbrecher["definition"];

export function create(parameters: Parameters): Definition {
    const { blink, circle } = parameters.first;

    return {
        ...baseUnit(parameters),
        ...mode<Degenbrecher>((battle, self) =>
            isReborn(battle, ref(self)) ? "Reborn" : "Default",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(blink.id, blink.initialTicks))
            .merge(initialCooldown(circle.id, circle.initialTicks))
            .merge(talents(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: combat(parameters),
    };
}

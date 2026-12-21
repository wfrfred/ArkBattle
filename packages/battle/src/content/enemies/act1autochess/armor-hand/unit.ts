import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { initialCooldown, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { attack, entry, hasOperator } from "./action.js";
import { launch } from "./flight.js";
import type { Parameters } from "./parameters.js";
import { protection } from "./passive.js";
import { branch } from "./return.js";

export type ArmorHand = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    actions.ActionCapability<ArmorHand>;

export type Definition = ArmorHand["definition"];

export function handPhase(unit: ArmorHand): "DOCKED" | "LAUNCHED" | "RETURNED" {
    const flight = unit.action.actions.get("Launch")!.state;
    if ("remaining" in flight && flight.remaining !== null) {
        return "LAUNCHED";
    }

    const born = unit.action.actions.get("BornAnim")!.state;

    return "returning" in born && born.returning ? "RETURNED" : "DOCKED";
}

export function create(parameters: Parameters): Definition {
    const normal = attack(parameters);
    const skill = launch(parameters, () => returned);
    const hooks = innateImmunities(parameters.immunities)
        .merge(protection)
        .merge(initialCooldown(skill.id, parameters.initialTicks));

    function assemble(returning: boolean): Definition {
        const born = entry(parameters, returning);

        return {
            ...baseUnit(parameters),
            hooks,
            layer: { type: "AIR" },
            locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
            shiftable: standardShiftable(parameters.massLevel),
            route: { alwaysCheckCurrentPoint: false },
            presence: {},
            blockable: { volume: 1, restrictions: [] },
            action: {
                ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
                engagementAttack: null,
                definitions: [born, skill, normal],
                select(battle, self) {
                    const flight = self.action.actions.get(skill)!;
                    if (
                        flight.state.remaining !== null ||
                        actions.hasExecution(battle, ref(self), null)
                    ) {
                        return { state: battle, value: [] };
                    }
                    if (actions.canStart(battle, ref(self.action.actions.get(born)!))) {
                        return { state: battle, value: [born.id] };
                    }
                    if (
                        actions.canStart(battle, ref(flight)) &&
                        branch(battle, parameters.blink) &&
                        branch(battle, parameters.origin) &&
                        hasOperator(battle, self)
                    ) {
                        return { state: battle, value: [skill.id] };
                    }

                    return { state: battle, value: [normal.id] };
                },
            },
        };
    }

    const returned = assemble(true);

    return assemble(false);
}

import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import {
    canStart,
    ref,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import type { Parameters } from "./parameters.js";
import { startRun } from "./run.js";

export type DomesticatedOriginiumSlug = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<DomesticatedOriginiumSlug>;

export type Definition = DomesticatedOriginiumSlug["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 32,
        releaseTicks: 16,
        maxScale: 1,
    });

    const run = silenceableAction(startRun(parameters), "BLOCK_START");

    return {
        ...baseUnit(parameters),
        ...mode<DomesticatedOriginiumSlug>((_battle, self) =>
            self.action.actions.get(run)!.state.running ? "Run" : "Default",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [run, attack],
            select(battle, self) {
                const skill = self.action.actions.get(run)!;
                if (skill.execution !== null) {
                    return { state: battle, value: [] };
                }

                const ready =
                    !skill.state.running && hpRatio(self) <= 0.5 && canStart(battle, ref(skill));

                return { state: battle, value: ready ? [run.id] : [attack.id] };
            },
        },
    };
}

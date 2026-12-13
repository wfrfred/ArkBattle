import { create as modifier } from "../../../../../core/common/modifier.js";
import type * as actions from "../../../../../core/unit/capability/action/index.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import { optional, update } from "../../../../../core/unit/index.js";
import { circle, attachEffects, launch, type ContactEffect } from "../alchemy-unit.js";
import { createDot } from "../dot.js";
import { createManualThrow } from "../manual-throw.js";
import type { Parameters } from "./parameters.js";
import type { Homebound } from "./unit.js";

export function slowingDot(id: string, power: number, interval: number, slow: number) {
    const definition = createDot(id, power, interval);

    return {
        ...definition,
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/speed`,
                        group: null,
                        value: [modifier({ finalScaler: 1 + slow })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/speed`),
                ),
            ),
    } satisfies typeof definition;
}

export function createThrow(
    skill: Pick<Parameters["skill"], "id" | "sp" | "cost" | "radius" | "durationTicks">,
    normal: Pick<actions.Definition, "id">,
    projectileId: string,
    ...programs: readonly ContactEffect[]
) {
    return createManualThrow<Homebound>(
        skill,
        normal,
        {
            id: "homebound/cast",
            faceDestination: true,
            timing: {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 40,
                triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                minScale: 0.1,
                maxScale: 1,
            },
        },
        launch(
            {
                id: projectileId,
                speed: 10,
                area: circle(skill.radius),
                cacheScale: 1,
                layers: ["GROUND"],
                durationTicks: skill.durationTicks,
                recipients: "ENEMIES",
            },
            attachEffects(...programs),
        ),
    );
}

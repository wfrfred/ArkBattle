import * as replacement from "../../../../common/actions/replacement.js";
import { candidates } from "../../attack.js";
import { createProjectile, launch } from "./ignition-projectile.js";
import { definition } from "./normal.js";
import type { Ignition, Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

export function createIgnition(parameters: Parameters, ignition: Ignition) {
    const projectile = createProjectile(ignition, parameters.penetration);
    const normal = definition(parameters);

    return replacement.create<object, object, Eyjafjalla>({
        ...normal,
        skill: ignition,
        normal,
        enhanced: {
            ...normal,
            hasTarget: (battle, unit) =>
                candidates(battle, unit, unit.range.tiles).some(() => true),
            output: (battle, host, shot) => launch(battle, host, shot.state.targets[0], projectile),
        },
    });
}

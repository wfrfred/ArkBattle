import * as replacement from "../../../../../common/actions/replacement.js";
import { defaultRangeDamageCandidates } from "../../../../../common/targeting.js";
import { createProjectile, launch } from "./projectile.js";
import { definition } from "../attack.js";
import type { Ignition, Parameters } from "../parameters.js";
import type { Eyjafjalla } from "../unit.js";

export function createS2(parameters: Parameters, ignition: Ignition) {
    const projectile = createProjectile(ignition, parameters.penetration);
    const normal = definition(parameters);

    return replacement.create<object, object, Eyjafjalla>({
        ...normal,
        skill: ignition,
        normal,
        enhanced: {
            ...normal,
            hasTarget: (battle, unit) =>
                defaultRangeDamageCandidates(battle, unit, unit.range.tiles).some(() => true),
            output: (battle, host, shot) =>
                launch(battle, host, shot.state.round.targets[0], projectile),
        },
    });
}

import { roundHit } from "../../../../../common/actions/attack.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import { all } from "../../../../../../core/unit/index.js";
import * as replacement from "../../../../../common/actions/replacement.js";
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
                all(battle)
                    .filter(targeting.damage(unit)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .filter(
                        targeting.inRange(
                            unit.position,
                            fromTiles(unit.range.tiles, unit.occupancy.direction),
                        ),
                    )
                    .some(() => true),
            output: (battle, host, shot) =>
                launch(
                    battle,
                    host,
                    shot.state.round.targets[0],
                    projectile,
                    roundHit(shot.state.round),
                ),
        },
    });
}

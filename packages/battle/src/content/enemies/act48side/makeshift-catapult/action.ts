import { World, type WorldPosition } from "../../../../core/geometry/coordinate.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { createVolley } from "./projectile.js";

export function createNormal({ rangeRadius, radius, intervalTicks }: Parameters) {
    const select = selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]);
    const launch = createVolley(radius);

    return createPrepared<object, { readonly tile: WorldPosition }, Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const { value: targets } = select(battle, host);
            const primary = targets[0]?.get(battle);
            if (primary === undefined) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets,
                    data: { tile: World.toTile(primary.position) },
                    hitType: "PHYSICAL",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 90,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [
                            { type: "RELEASE", offsetTicks: 72 },
                            { type: "OUTPUT", offsetTicks: 72 + intervalTicks },
                            { type: "OUTPUT", offsetTicks: 72 + 2 * intervalTicks },
                        ],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            return launch(
                battle,
                host.get(battle)!,
                round.targets[0],
                round.data.tile,
                roundHit(round),
            );
        },
    });
}

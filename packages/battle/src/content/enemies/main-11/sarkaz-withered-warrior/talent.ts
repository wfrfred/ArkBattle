import { deathProjectile } from "../../mechanics/death-projectile.js";
import { pollute } from "../../mechanics/pollution.js";
import type { Parameters } from "./parameters.js";

export function pollutedDeath(parameters: Parameters) {
    return deathProjectile("sarkaz-withered-warrior/polluted-death", (battle, source) =>
        pollute(battle, source, source.position, {
            id: "projectile_enemy_nhpbr_polluted",
            radius: parameters.radius,
            contactTicks: null,
            lifetimeTicks: parameters.lifetimeTicks,
            lowland: parameters.lowland,
            highland: parameters.highland,
        }),
    );
}

import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import { normalAttack, projectile, type Attachment } from "../attack.js";
import type { Parameters } from "./parameters.js";

export function missile(
    id: string,
    scale: number,
    ice: Parameters["ice"],
): ReturnType<typeof projectile> {
    const attach: Attachment =
        ice === null
            ? (battle) => battle
            : (battle, source, target) => applyColdForEnemy(battle, target, source, ice.ticks);

    return projectile(id, 9, scale, attach);
}

export function createNormal(ice: Parameters["ice"]) {
    return normalAttack(
        1,
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 38,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
            minScale: 0.1,
            maxScale: 1,
        },
        missile("projectile_chr_gnosis", 1, ice),
    );
}

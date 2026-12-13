import { create, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import { selectTarget, windup } from "../attack.js";
import { artsProjectile, chimeraProjectile } from "./projectile.js";
import type { Amiya } from "./unit.js";

export function createAttack(mode: "NORMAL" | "CHIMERA") {
    const normal = mode === "NORMAL";
    const launch = normal ? artsProjectile("projectile_amiya", 1) : chimeraProjectile;

    return create<Amiya>({
        id: normal ? "normal-attack" : "amiya/chimera",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        hitType: normal ? "ARTS" : null,
        select: (battle, host) => ({
            state: battle,
            value: selectTarget(battle, host.get(battle)!),
        }),
        onStart: faceTarget,
        timing(battle, host) {
            const { period, release } = windup(host.get(battle)!, normal ? 0.483 : 0.867);

            return {
                type: "FIXED",
                durationTicks: period,
                triggers: [{ type: "RELEASE", offsetTicks: release }],
            };
        },
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], roundHit(self.state.round)),
    });
}

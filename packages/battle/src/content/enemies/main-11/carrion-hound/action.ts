import { duration, install } from "../../../../core/effect/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { create as createAttack } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { blockerStrike, type Host } from "../../common/attack.js";
import { bleeding } from "./bleeding.js";
import type { Parameters } from "./parameters.js";

export function createNormal({ bleedingDamage, durationTicks }: Parameters) {
    const strike = meleeOutput("PHYSICAL");
    const bleed = bleeding(bleedingDamage);

    return createAttack<Host>({
        ...blockerStrike("normal-attack", "PHYSICAL", {
            durationTicks: 46,
            releaseTicks: 23,
            maxScale: 1,
        }),
        output(battle, host, self, action, index) {
            const target = self.state.round.targets[0];
            battle = strike(battle, host, self, action, index);

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return install(battle, target, bleed, {
                source: host,
                scopes: [],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: duration(durationTicks),
            }).state;
        },
    });
}

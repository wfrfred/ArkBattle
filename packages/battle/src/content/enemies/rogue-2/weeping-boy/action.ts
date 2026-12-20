import { duration, install } from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { create, roundHit } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { blockerStrike, type Host } from "../../common/attack.js";

export function createAttack(stunTicks: number) {
    const hit = meleeOutput("PHYSICAL");

    return create<Host>({
        ...blockerStrike("normal-attack", "PHYSICAL", {
            durationTicks: 47,
            releaseTicks: 23,
            maxScale: 1,
        }),
        output(battle, host, self, action, index) {
            const { round } = self.state;
            const target = round.targets[0];
            if (roundHit(round) === "HIT" && canReceiveHp(battle, target)) {
                battle = install(battle, target, stun, {
                    source: host,
                    scopes: [],
                    expiration: duration(stunTicks),
                    enabled: true,
                    resistable: true,
                    durable: false,
                }).state;
            }

            return host.get(battle)?.lifecycle === "ACTIVE"
                ? hit(battle, host, self, action, index)
                : battle;
        },
    });
}

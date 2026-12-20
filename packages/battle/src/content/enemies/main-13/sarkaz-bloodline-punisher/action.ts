import { duration, install } from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { faceTarget, roundHit } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { selectBlocker } from "../../common/targeting.js";
import { chargedStrike } from "../../mechanics/charged-strike.js";
import type { Parameters as Combat } from "./parameters.js";

function swing(durationTicks: number, releaseTicks: number): Parameters<typeof chargedStrike>[2] {
    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: selectBlocker(battle, host.get(battle)!),
                    data: {},
                    hitType: "PHYSICAL",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output: meleeOutput("PHYSICAL"),
    };
}

export function createAttack({ strike, stunTicks }: Combat) {
    const skill = swing(48, 17);

    return chargedStrike(strike, "MELEE", swing(45, 16), {
        ...skill,
        hasTarget: (battle, unit) => selectBlocker(battle, unit).length > 0,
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
                ? skill.output(battle, host, self, action, index)
                : battle;
        },
    });
}

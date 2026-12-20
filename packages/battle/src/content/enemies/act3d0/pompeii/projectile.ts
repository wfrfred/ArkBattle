import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";
import type { Parameters } from "./parameters.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function fireball({ power, intervalTicks, durationTicks }: Parameters["burn"]) {
    const id = "pompeii/burn";
    const burn: effects.Definition<PeriodicTimer, Unit & Vitality> = {
        id,
        group: { id, type: "EXTEND" },
        initialize: () => periodic(intervalTicks),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: null,
                    target: self.ref.host,
                    attackType: "BUFF",
                    applyWay: "NONE",
                    hitRecovery: false,
                    attackHit: null,
                    parameters: { type: "ARTS", attack: { power } },
                }),
            ).state;
        },
    };

    return singleTarget.create<Unit & Host, Shot>(
        { id: "projectile_lslime", speedPerSecond: 6, lifetimeTicks: secondsToTicks(5) },
        (battle, host, target, shot) => {
            const source = host.get(battle);
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: source?.lifecycle === "ACTIVE" ? host : null,
                    killer: host,
                    target,
                    attackHit: shot.attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power:
                                source?.lifecycle === "ACTIVE"
                                    ? resolveAttack(battle, source)
                                    : shot.power,
                        },
                    },
                }),
            ).state;

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return effects.install(battle, target, burn, {
                source: host,
                scopes: [],
                expiration: effects.duration(durationTicks),
                enabled: true,
                durable: false,
                resistable: false,
            }).state;
        },
    );
}

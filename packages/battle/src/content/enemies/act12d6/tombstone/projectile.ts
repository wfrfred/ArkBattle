import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import { impact } from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Host } from "../../common/attack.js";
import { arrivalSplashTargets } from "../../common/projectile.js";

interface Shot {
    readonly launcher: Unit & Host;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

const launch = tracking.standard<Unit & Host, Unit & Vitality, Shot>(
    { id: "projectile_enemy_flking", speedPerSecond: 5, lifetimeTicks: secondsToTicks(10) },
    (battle, self, reason) => {
        if (reason === "ELIMINATED") {
            return battle;
        }

        battle = impact(battle, self, null);
        const { source: host, target: primary, snapshot } = self.state;
        const targets = arrivalSplashTargets(battle, self, reason, [
            { type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] },
        ]);

        for (const target of targets) {
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            const source = host.get(battle);
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: source?.lifecycle === "ACTIVE" ? host : null,
                    killer: host,
                    target,
                    attackHit: snapshot.attackHit,
                    attackType: target === primary ? "NORMAL" : "SPLASH",
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power:
                                source?.lifecycle !== "ACTIVE"
                                    ? snapshot.power
                                    : resolveAttack(battle, source),
                        },
                    },
                }),
            ).state;
        }

        return battle;
    },
);

export const shoot: AttackDefinition<Host>["output"] = (battle, host, self) => {
    const launcher = host.get(battle)!;
    const { round } = self.state;
    const primary = round.targets[0];
    if (!canReceiveHp(battle, primary)) {
        return battle;
    }

    return launch(battle, host, primary, {
        launcher,
        power: resolveAttack(battle, launcher),
        attackHit: roundHit(round),
    }).state;
};

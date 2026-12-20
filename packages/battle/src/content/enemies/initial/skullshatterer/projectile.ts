import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    removeContribution,
    setContribution,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../core/unit/index.js";
import { type AttackDefinition, roundHit } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Host } from "../../common/attack.js";
import { arrivalSplashTargets } from "../../common/projectile.js";

interface Grenade {
    readonly launcher: Unit & Host;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function grenade(defensePenalty: number): AttackDefinition<Host>["output"] {
    const id = "skullshatterer/defense-down";
    const debuff: effects.Definition<object, Unit & Vitality> = {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ multiplier: defensePenalty })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };
    const launch = tracking.standard<Unit & Host, Unit & Vitality, Grenade>(
        { id: "projectile_skulsr", speedPerSecond: 5, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { source, target: primary, snapshot } = self.state;
            const targets = arrivalSplashTargets(battle, self, reason, [
                { type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] },
            ]);

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const current = source.get(battle);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: current?.lifecycle === "ACTIVE" ? source : null,
                        killer: source,
                        target,
                        attackHit: snapshot.attackHit,
                        attackType: target === primary ? "NORMAL" : "SPLASH",
                        applyWay: "RANGED",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power:
                                    current?.lifecycle !== "ACTIVE"
                                        ? snapshot.power
                                        : resolveAttack(battle, current),
                                multiplier: 0.26,
                            },
                        },
                    }),
                ).state;

                if (canReceiveHp(battle, target)) {
                    battle = effects.install(battle, target, debuff, {
                        source,
                        scopes: [],
                        expiration: effects.duration(secondsToTicks(5)),
                        enabled: true,
                        resistable: false,
                        durable: false,
                    }).state;
                }
            }

            return battle;
        },
    );

    return (battle, host, self) => {
        const launcher = host.get(battle)!;
        const { round } = self.state;
        if (!canReceiveHp(battle, round.targets[0])) {
            return battle;
        }

        return launch(battle, host, round.targets[0], {
            launcher,
            power: resolveAttack(battle, launcher),
            attackHit: roundHit(round),
        }).state;
    };
}

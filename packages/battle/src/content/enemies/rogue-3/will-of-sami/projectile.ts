import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../core/unit/index.js";
import { impact, launch } from "../../../common/projectiles/event.js";
import { targets } from "./targeting.js";
import type { WillOfSami } from "./unit.js";

interface Shot {
    readonly launcher: WillOfSami;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
    readonly startedAt: number;
}

const icicle: projectiles.Definition<Shot> = {
    id: "projectile_enemy_smdeer_2",
    onTick(battle, self) {
        return battle.tick >= self.state.startedAt + secondsToTicks(1)
            ? projectiles.remove(battle, ref(self), "ARRIVED")
            : battle;
    },
    onEnd(battle, self, reason) {
        if (reason !== "ARRIVED") {
            return battle;
        }

        battle = impact(battle, self, null);
        const { launcher, power, attackHit } = self.state;
        const host = ref(launcher);
        const victims = targets(battle, host.get(battle) ?? launcher)
            .filter(
                targeting.inRange(self.position, [
                    { type: "CIRCLE", offset: [0, 0], radius: 0.25 },
                ]),
            )
            .map(ref)
            .toArray();

        for (const target of victims) {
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
                    attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power:
                                source?.lifecycle === "ACTIVE"
                                    ? resolveAttack(battle, source)
                                    : power,
                        },
                    },
                }),
            ).state;
        }

        return battle;
    },
};

function drop(battle: BattleState, self: projectiles.Projectile<Shot>) {
    const shot = projectiles.initialize(battle, {
        definition: icicle,
        side: self.side,
        position: self.position,
        state: { ...self.state, startedAt: battle.tick },
    });

    return launch(shot.state, shot.value, ref(self.state.launcher));
}

const rowTicks = secondsToTicks(1 / 5);
const column: projectiles.Definition<Shot> = {
    id: "projectile_enemy_smdeer",
    onEnter: drop,
    onTick(battle, self) {
        const elapsed = battle.tick - self.state.startedAt;
        const y = battle.battlefield.map.rows - 1 - elapsed / rowTicks;
        if (elapsed >= secondsToTicks(10)) {
            return projectiles.remove(battle, ref(self), "EXPIRED");
        }

        if (y < 0) {
            return battle;
        }

        battle = projectiles.update(battle, ref(self), { position: [self.position[0], y] });

        return elapsed % rowTicks === 0 ? drop(battle, ref(self).get(battle)!) : battle;
    },
};

export function launchColumn(
    battle: BattleState,
    launcher: WillOfSami,
    x: number,
    attackHit: damage.AttackHit,
) {
    const shot = projectiles.initialize(battle, {
        definition: column,
        side: launcher.side.value,
        position: [x, battle.battlefield.map.rows - 1],
        state: {
            launcher,
            power: resolveAttack(battle, launcher),
            attackHit,
            startedAt: battle.tick,
        },
    });

    return launch(shot.state, shot.value, ref(launcher));
}

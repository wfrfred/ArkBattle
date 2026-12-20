import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";

type Source = Unit & Offense & Sided;

interface Flight extends tracking.FlightState {
    readonly target: Ref<Unit & Vitality>;
    readonly source: Source;
    readonly attackHit: damage.AttackHit;
    readonly power: number;
}

const shell = {
    id: "projectile_enemy_mnctpt",
    speedPerSecond: 8,
    lifetimeTicks: secondsToTicks(10),
};

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Definition = projectiles.Definition<Flight, Capabilities> &
    projectiles.Eliminatable["definition"];

export function createVolley(radius: number) {
    function onTick(battle: BattleState, self: projectiles.Projectile<Flight> & Capabilities) {
        const reference = ref(self);
        const progress = tracking.advance(
            battle,
            self,
            perSecondToPerTick(shell.speedPerSecond),
            projectiles.resolveMoveScale(self),
            shell.lifetimeTicks,
        );
        const { position, destination, elapsedTicks, reason } = progress;
        battle = projectiles.update(battle, reference, {
            position,
            state: { ...self.state, destination, elapsedTicks },
        });

        return reason === null ? battle : projectiles.remove(battle, reference, reason);
    }

    const projectile: Definition = {
        id: shell.id,
        eliminatable: true,
        target: tracking.target,
        onTick,
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { source, attackHit, power } = self.state;
            const host = ref(source);
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        host.get(battle) ?? source,
                        (rule) => rule === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const live = host.get(battle);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: live === undefined ? null : host,
                        killer: host,
                        target,
                        attackHit,
                        applyWay: "RANGED",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power: live === undefined ? power : resolveAttack(battle, live),
                            },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    };

    return (
        battle: BattleState,
        source: Source,
        target: Ref<Unit & Vitality>,
        input: WorldPosition,
        attackHit: damage.AttackHit,
    ) => {
        const destination = target.get(battle)?.position ?? input;
        const state = {
            source,
            target,
            destination,
            attackHit,
            power: resolveAttack(battle, source),
            elapsedTicks: 0,
        };

        const created = projectiles.initialize<Flight, Capabilities, Definition>(battle, {
            definition: projectile,
            position: source.position,
            side: source.side.value,
            move: { contributions: [] },
            state,
        });

        return projectileEvent.launch(created.state, created.value, ref(source));
    };
}

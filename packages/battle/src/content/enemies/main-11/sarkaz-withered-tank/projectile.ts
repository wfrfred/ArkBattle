import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { pollute } from "../../mechanics/pollution.js";
import type { Parameters } from "./parameters.js";

type Source = Unit & Offense & Sided;

interface Flight extends tracking.FlightState {
    readonly target: Ref<Unit & Vitality>;
    readonly source: Source;
    readonly attackHit: damage.AttackHit;
    readonly power: number;
}

export const shell = {
    id: "projectile_enemy_nhtank",
    speedPerSecond: 4,
    lifetimeTicks: secondsToTicks(20),
};

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Definition = projectiles.Definition<Flight, Capabilities> &
    projectiles.Eliminatable["definition"];

export function barrage(parameters: Parameters) {
    function onTick(battle: BattleState, self: projectiles.Projectile<Flight> & Capabilities) {
        const reference = ref(self);
        const progress = tracking.advance(
            battle,
            self,
            perSecondToPerTick(shell.speedPerSecond),
            projectiles.resolveMoveScale(self),
            self.definition === ordinary ? shell.lifetimeTicks : parameters.lifetimeTicks,
        );
        const { position, destination, elapsedTicks, reason } = progress;
        battle = projectiles.update(battle, reference, {
            position,
            state: { ...self.state, destination, elapsedTicks },
        });

        return reason === null ? battle : projectiles.remove(battle, reference, reason);
    }

    const ordinary: Definition = {
        id: shell.id,
        eliminatable: true,
        target: tracking.target,
        onTick,
        onEnd(battle, self, reason) {
            const { source, target, attackHit, power } = self.state;
            if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target);
            const host = ref(source);
            const live = host.get(battle);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: live === undefined ? null : host,
                    killer: host,
                    target,
                    attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: live === undefined ? power : resolveAttack(battle, live) },
                    },
                }),
            ).state;
        },
    };
    const polluted: Definition = {
        id: "projectile_enemy_nhtank_polluted",
        eliminatable: true,
        target: tracking.target,
        onTick,
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const lifetimeTicks = Math.min(
                parameters.delayTicks,
                parameters.lifetimeTicks - self.state.elapsedTicks,
            );
            if (lifetimeTicks <= 0) {
                return battle;
            }

            return pollute(battle, self.state.source, self.position, {
                id: polluted.id,
                radius: 1.7,
                lifetimeTicks,
                lowland: parameters.lowland,
                highland: parameters.highland,
                contactTicks: secondsToTicks(1.1),
            });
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

        for (const definition of [ordinary, polluted]) {
            const created = projectiles.initialize<Flight, Capabilities, Definition>(battle, {
                definition,
                position: source.position,
                side: source.side.value,
                move: { contributions: [] },
                state,
            });
            battle = projectileEvent.launch(created.state, created.value, ref(source));
        }

        return battle;
    };
}

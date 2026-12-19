import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { selectUnvisited } from "../../../../common/chain.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { hit, lifetimeTicks, nearby, type Shot, type Target } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Archetto } from "./unit.js";

interface Impact extends Shot {
    readonly source: Ref<Archetto>;
    readonly target: Ref<Target>;
}

interface Flight extends Impact {
    readonly destination: WorldPosition;
    readonly elapsedTicks: number;
    readonly selectionSource: Archetto;
    readonly visited: readonly Ref<Target>[];
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

function strike(battle: BattleState, shot: Impact, count: number, scale: number) {
    const { source, target, power, attackHit } = shot;

    // Queued hits outlive both the travelling arrow and its caster.
    const pending: effects.Definition<Impact, null> = {
        id: "archetto/s2-hit",
        group: null,
        initialize: () => ({ source, target, power, attackHit }),
        onEnd: (battle, { state }, reason) =>
            reason === "EXPIRED" ? hit(battle, state.source, state.target, state, scale) : battle,
    };

    for (let i = 1; i < count; i++) {
        battle = effects.install(battle, null, pending, {
            source,
            scopes: [],
            enabled: true,
            durable: true,
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(i * 0.15) },
        }).state;
    }

    return hit(battle, source, target, shot, scale);
}

export function bounce(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const definition: projectiles.Definition<Flight, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_archet_s2",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const identity = ref(self);
            const { visited, source, target, selectionSource } = self.state;
            const speed = perSecondToPerTick(visited.length === 0 ? 10 : 6);
            const { position, destination, elapsedTicks, reason } = tracking.advance(
                battle,
                self,
                speed,
                projectiles.resolveMoveScale(self),
                lifetimeTicks,
            );
            const state = { ...self.state, destination, elapsedTicks };
            battle = projectiles.update(battle, identity, { position, state });

            if (reason === null) {
                return battle;
            }
            if (reason === "EXPIRED") {
                return projectiles.remove(battle, identity, reason);
            }

            const count = skill.hits - visited.length;
            if (canReceiveHp(battle, target)) {
                battle = projectileEvent.impact(battle, self, target, position);
                battle = strike(battle, state, count, skill.scale);
            }

            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (count === 1) {
                return projectiles.remove(battle, identity, "ARRIVED");
            }

            const history = [...visited, target];
            const candidates = nearby(battle, source.get(battle) ?? selectionSource, position);
            const next = selectUnvisited(candidates, targeting.distance(position), history);

            return next === undefined
                ? projectiles.remove(battle, identity, "ARRIVED")
                : projectiles.update(battle, identity, {
                      position,
                      state: {
                          ...state,
                          visited: history,
                          target: ref(next),
                          destination: next.position,
                      },
                  });
        },
    };

    return (
        battle: BattleState,
        host: Ref<Archetto>,
        target: Ref<Target>,
        input: WorldPosition,
        attackHit: AttackHit,
    ) => {
        const source = host.get(battle)!;
        const created = projectiles.initialize<Flight, Capabilities, typeof definition>(battle, {
            definition,
            side: source.side.value,
            position: source.position,
            move: { contributions: [] },
            state: {
                source: host,
                selectionSource: source,
                power: resolveAttack(battle, source),
                attackHit,
                target,
                destination: target.get(battle)?.position ?? input,
                elapsedTicks: 0,
                visited: [],
            },
        });

        return projectileEvent.launch(created.state, created.value, host);
    };
}

import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all } from "../../../../../core/unit/index.js";
import { selectUnvisited } from "../../../../common/chain.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { neuralHit, request, type Shot, type Target } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Mantra } from "./unit.js";

interface Flight extends Shot {
    readonly source: Ref<Mantra>;
    readonly selectionSource: Mantra;
    readonly target: Ref<Target>;
    readonly destination: WorldPosition;
    readonly visited: readonly Ref<Target>[];
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export function bounce(skill: Extract<Parameters["skill"], { type: "S2" | "S3" }>) {
    const overflow = skill.type === "S3";
    const initialSpeed = perSecondToPerTick(overflow ? 30 : 10);
    const jumpSpeed = perSecondToPerTick(overflow ? 4 : 3.2);
    const hit =
        skill.type === "S2"
            ? (battle: State, shot: Flight) =>
                  neuralHit(
                      battle,
                      shot.source,
                      shot.target,
                      shot,
                      shot.visited.length === 0 ? skill.scale : skill.jumpScale,
                      skill,
                  )
            : (battle: State, shot: Flight) =>
                  damage.deal(
                      battle,
                      request(battle, shot.source, shot.target, shot, "ELEMENTAL", skill.scale),
                  ).state;

    const definition: projectiles.Definition<Flight, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: overflow ? "projectile_chr_mantra_s3_2" : "projectile_chr_mantra_s2",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const identity = ref(self);
            const { source, target, selectionSource, visited } = self.state;
            const { position, destination, reached } = tracking.move(
                battle,
                self,
                visited.length === 0 ? initialSpeed : jumpSpeed,
                projectiles.resolveMoveScale(self),
            );
            const state = { ...self.state, destination };
            battle = projectiles.update(battle, identity, { position, state });

            if (!reached) {
                return battle;
            }

            if (canReceiveHp(battle, target)) {
                battle = projectileEvent.impact(battle, self, target, position);
                battle = hit(battle, state);
            }
            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const history = [...visited, target];
            if (history.length === skill.maxHits) {
                return projectiles.remove(battle, identity, "ARRIVED");
            }

            const candidates = all(battle)
                .filter(targeting.damage(source.get(battle) ?? selectionSource)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: 2 }]),
                );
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
        battle: State,
        host: Ref<Mantra>,
        target: Ref<Target>,
        attackHit: damage.AttackHit | null,
    ) => {
        const source = host.get(battle);
        const victim = target.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            victim === undefined ||
            !canReceiveHp(battle, target)
        ) {
            return battle;
        }

        const created = projectiles.initialize<Flight, Capabilities, typeof definition>(battle, {
            definition,
            side: source.side.value,
            position: overflow ? victim.position : source.position,
            move: { contributions: [] },
            state: {
                source: host,
                selectionSource: source,
                power: resolveAttack(battle, source),
                attackHit,
                target,
                destination: victim.position,
                visited: [],
            },
        });

        return projectileEvent.launch(created.state, created.value, host);
    };
}

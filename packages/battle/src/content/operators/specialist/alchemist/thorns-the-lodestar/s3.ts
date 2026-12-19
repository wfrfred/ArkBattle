import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { forHost } from "../../../../../core/effect/index.js";
import { World, type WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import type * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import { createManualCast } from "../manual-throw.js";
import { anchorFor, flightTicks } from "./anchor.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { createRegion } from "./polygon.js";
import { allies, extension } from "./talent.js";
import type { Thorns } from "./unit.js";

interface Cast {
    readonly activation: ActivationRef;
    readonly points: readonly WorldPosition[];
}

interface Flight {
    readonly origin: WorldPosition;
    readonly destination: WorldPosition;
    readonly arrives: number;
}

const bottle: projectiles.Definition<Flight> & {
    readonly alchemyUnit: true;
    readonly eliminatable: true;
} = {
    id: "projectile_chr_thorn2_s3",
    alchemyUnit: true,
    eliminatable: true,
    onTick(battle, self) {
        const { origin, destination, arrives } = self.state;
        if (battle.tick >= arrives) {
            battle = projectiles.update(battle, ref(self), { position: destination });
            battle = projectileEvents.impact(battle, self, null, destination);

            return projectiles.remove(battle, ref(self), "ARRIVED");
        }

        return projectiles.update(battle, ref(self), {
            position: Vec2.lerp(origin, destination, 1 - (arrives - battle.tick) / flightTicks),
        });
    },
};

function capacity(target: Blocker) {
    return blocker.resolveCapacity(target.definition.blocker, target.blocker);
}

function points(battle: BattleState, source: Thorns, count: number) {
    const candidates = allies(battle, source, false)
        .filter(blocker.hasBlocker)
        .filter((unit) => unit.definition.profession.base !== "TOKEN")
        .filter(
            (unit) =>
                !forHost(battle, ref(unit)).some(
                    (effect) =>
                        effect.source === ref(source) &&
                        effect.definition.id === "thorn2_s_3[buff]" &&
                        effect.lifecycle === "ACTIVE",
                ),
        );

    return topK(candidates, count, (a, b) => capacity(a) - capacity(b) || b.ref.id - a.ref.id).map(
        (target) => World.toTile(target.position),
    );
}

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    parameters: Parameters,
    normal: Pick<actions.Definition, "id">,
) {
    const launch = createRegion(skill, parameters.cacheScale);

    return createManualCast<Thorns, Cast>(skill, normal, {
        id: "thorns-the-lodestar/cast-s3",
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const selected = points(battle, unit, skill.count);

            return {
                state: battle,
                value:
                    selected.length === 0
                        ? null
                        : {
                              hitType: null,
                              timing: timing(21),
                              data: { activation: ref(active), points: selected },
                          },
            };
        },
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { points } = self.state.round.data;

            for (const destination of points) {
                const created = projectiles.initialize<Flight, object, typeof bottle>(battle, {
                    definition: bottle,
                    side: source.side.value,
                    position: source.position,
                    state: {
                        origin: source.position,
                        destination,
                        arrives: battle.tick + flightTicks,
                    },
                });
                battle = projectileEvents.launch(created.state, created.value, host);
            }

            return launch(
                battle,
                source,
                points,
                anchorFor(battle, host),
                resolveAttack(battle, source),
                extension(battle, source, parameters),
            );
        },
    });
}

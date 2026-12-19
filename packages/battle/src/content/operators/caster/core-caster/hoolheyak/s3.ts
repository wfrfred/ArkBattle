import { next } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Tile } from "../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import type { Range } from "../../../../../core/geometry/range.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { TICKS_PER_SECOND, secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttackPeriod } from "../../../../../core/unit/capability/action/index.js";
import { turn } from "../../../../../core/unit/capability/facing/index.js";
import { resolveAttack, sampleHit } from "../../../../../core/unit/capability/offense/index.js";
import { all } from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import { createRelease, type SingleAttackTiming } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { selectTarget } from "../attack.js";
import { impact, type Snapshot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Hoolheyak } from "./unit.js";

interface Wind extends Snapshot {
    readonly host: Ref<Hoolheyak>;
    readonly caster: Hoolheyak;
    readonly direction: Vec2;
    readonly elapsedTicks: number;
    readonly stopAt: number | null;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

const box: Range = [{ type: "BOX", offset: [0, 0], halfExtents: [0.5, 0.5] }];
const lifetime = 4 * TICKS_PER_SECOND;
const peak = lifetime * 0.4428085;

function windTiming(periodTicks: number): SingleAttackTiming {
    const loopTicks = 96;
    const scale = Math.min(1.2, Math.max(0.1, periodTicks / loopTicks));
    // Skill_3_Loop scales the explicit delay even though its OnAttack event is ignored.
    const delay = Math.min(periodTicks, 0.5 * TICKS_PER_SECOND * scale);
    const release = Math.max(1, roundToEven(delay));
    const recovery = Math.max(1, roundToEven(loopTicks * scale - release));

    return {
        type: "FIXED",
        durationTicks: release + recovery,
        triggers: [{ type: "RELEASE", offsetTicks: release }],
    };
}

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    silenceTicks: number,
) {
    const wind: projectiles.Definition<Wind, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_heyak_s3",
        eliminatable: true,
        onTick(battle, self) {
            const { host, caster, direction, stopAt } = self.state;
            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            if (elapsedTicks >= lifetime) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }
            if (stopAt !== null && elapsedTicks >= stopAt) {
                return projectiles.remove(battle, ref(self), "ARRIVED");
            }

            const state = { ...self.state, elapsedTicks };
            if (elapsedTicks <= 0 || stopAt !== null) {
                return projectiles.update(battle, ref(self), { state });
            }

            const position = Vec2.add(
                self.position,
                Vec2.scale(direction, Math.min(delta, elapsedTicks) / TICKS_PER_SECOND),
            );
            const source = host.get(battle) ?? caster;
            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(position, box));
            const [target] = topK(candidates, 1, hatred(battle));
            if (target === undefined) {
                return projectiles.update(battle, ref(self), { position, state });
            }

            battle = projectiles.update(battle, ref(self), {
                position,
                state: { ...state, stopAt: elapsedTicks + 0.13 * TICKS_PER_SECOND },
            });
            const scale =
                skill.minScale +
                (skill.maxScale - skill.minScale) * Math.min(1, elapsedTicks / peak);

            battle = projectileEvent.impact(battle, self, ref(target), position);

            return impact(
                battle,
                host,
                ref(target),
                state,
                scale,
                skill.levitateTicks,
                silenceTicks,
            );
        },
    };

    return createRelease<object, object, Hoolheyak>({
        id: "hoolheyak/s3",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const source = host.get(state)!;
            if (selectTarget(state, source).length === 0) {
                return { state, value: null };
            }

            return {
                state,
                value: {
                    data: {},
                    hitType: null,
                    timing: windTiming(resolveAttackPeriod(source)),
                },
            };
        },
        onStart: (battle, host) =>
            turn(battle, host, host.get(battle)!.occupancy.direction === "LEFT" ? "LEFT" : "RIGHT"),
        output(battle, host) {
            const caster = host.get(battle)!;
            const direction = caster.occupancy.direction!;
            const power = resolveAttack(battle, caster);

            for (const lane of [0, 1, -1]) {
                const hit = sampleHit(battle, caster, "ARTS");
                const delay = next(hit.state);
                const shot = projectiles.initialize<Wind, Capabilities, typeof wind>(delay.state, {
                    definition: wind,
                    side: caster.side.value,
                    move: { contributions: [] },
                    position: Vec2.add(caster.position, Tile.rotate([0, lane], direction)),
                    state: {
                        host,
                        caster,
                        power,
                        hit: hit.value,
                        direction: Direction.vector(direction),
                        elapsedTicks: -secondsToTicks(delay.value * 0.3),
                        stopAt: null,
                    },
                });
                battle = projectileEvent.launch(shot.state, shot.value, host);
            }

            return battle;
        },
    });
}

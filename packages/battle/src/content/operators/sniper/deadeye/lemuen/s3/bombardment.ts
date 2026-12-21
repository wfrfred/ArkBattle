import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { next } from "../../../../../../core/battle/rng.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { camouflageRestriction } from "../../../../../../core/effects/visibility.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import type { Action } from "../../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../../core/unit/capability/presence/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { all } from "../../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../../common/projectiles/event.js";
import { currentRoundHit, type ReleaseState } from "../../../../../common/actions/attack.js";
import type { Target } from "../attack.js";
import type { Parameters } from "../parameters.js";
import type { Lemuen } from "../unit.js";

export type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Origin = Ref<Action<object, ReleaseState>>;

interface Mark {
    readonly origin: Origin;
    readonly target: Ref<Target>;
}

export type Marker = Ref<projectiles.Projectile<Mark>>;

interface Dispatch {
    readonly origin: Origin;
    readonly selectionSource: Lemuen;
    readonly power: number;
    readonly delay: number;
    readonly elapsed: number;
}

interface Strike {
    readonly selectionSource: Lemuen;
    readonly power: number;
    readonly attackHit: damage.AttackHit | null;
    readonly elapsed: number;
}

type Projectile<S extends object> = projectiles.Definition<S, projectiles.Slowable> &
    projectiles.Eliminatable["definition"];

function position(battle: BattleState, marker: projectiles.Projectile<Mark>) {
    const target = marker.state.target.get(battle);

    return target && isPresent(target) && canReceiveHp(battle, marker.state.target)
        ? target.position
        : marker.position;
}

const marker: Projectile<Mark> = {
    id: "projectile_chr_lemuen_s3_aim",
    target: (_battle, self) => self.state.target,
    eliminatable: true,
    onTick(battle, self) {
        return projectiles.update(battle, ref(self), { position: position(battle, self) });
    },
};

export function mark(battle: BattleState, source: Lemuen, target: Ref<Target>, origin: Origin) {
    const created = projectiles.initialize<Mark, projectiles.Slowable, typeof marker>(battle, {
        definition: marker,
        position: target.get(battle)!.position,
        side: source.side.value,
        move: { contributions: [] },
        state: { origin, target },
    });

    return {
        state: projectileEvent.launch(created.state, created.value, null),
        value: ref(created.value),
    };
}

function strike({ radius, center, innerScale, outerScale }: Skill): Projectile<Strike> {
    return {
        id: "projectile_chr_lemuen_s3_attack",
        eliminatable: true,
        onTick(battle, self) {
            const elapsed = self.state.elapsed + projectiles.resolveMoveScale(self);
            if (elapsed >= secondsToTicks(0.25)) {
                return projectiles.remove(battle, ref(self), "ARRIVED");
            }

            return projectiles.update(battle, ref(self), { state: { ...self.state, elapsed } });
        },
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { selectionSource, power, attackHit } = self.state;
            const source = ref(selectionSource);
            const victims = all(battle)
                .filter(
                    targeting.damage(
                        source.get(battle) ?? selectionSource,
                        (r) => r === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [{ type: "CIRCLE", radius, offset: [0, 0] }]),
                )
                .map((unit) => ({
                    target: ref(unit),
                    scale:
                        Vec2.distanceSquared(unit.position, self.position) <= center * center
                            ? innerScale
                            : outerScale,
                }))
                .toArray();

            for (const { target, scale } of victims) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const request = damage.createRequest({
                    source: source.get(battle)?.lifecycle === "ACTIVE" ? source : null,
                    killer: source,
                    target,
                    attackHit,
                    attackType: "SPLASH",
                    applyWay: "RANGED",
                    parameters: { type: "PHYSICAL", attack: { power: power * scale } },
                });
                const formulated = damage.formula(battle, request, request.source, {
                    exclude: [[damage.sourceFormula, null]],
                });
                battle = damage.apply(damage.output(formulated)).state;
            }

            return battle;
        },
    };
}

function dispatch(skill: Skill): Projectile<Dispatch> {
    const impact = strike(skill);

    return {
        id: "projectile_chr_lemuen_s3",
        eliminatable: true,
        onTick(battle, self) {
            const elapsed = self.state.elapsed + projectiles.resolveMoveScale(self);
            if (elapsed >= secondsToTicks(10)) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }
            if (elapsed >= self.state.delay) {
                return projectiles.remove(battle, ref(self), "ARRIVED");
            }

            return projectiles.update(battle, ref(self), { state: { ...self.state, elapsed } });
        },
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED") {
                return battle;
            }

            const { origin, selectionSource, power } = self.state;
            const x = next(battle);
            const y = next(x.state);
            battle = y.state;
            const vector: Vec2 = [2 * x.value - 1, 2 * y.value - 1];
            const length = Vec2.length(vector);
            const position =
                length <= 1e-5
                    ? self.position
                    : Vec2.add(self.position, Vec2.scale(vector, skill.offset / length));
            const created = projectiles.initialize<Strike, projectiles.Slowable, typeof impact>(
                battle,
                {
                    definition: impact,
                    position,
                    side: self.side,
                    move: { contributions: [] },
                    state: {
                        selectionSource,
                        power,
                        elapsed: 0,
                        attackHit: currentRoundHit(battle, origin),
                    },
                },
            );

            return projectileEvent.launch(created.state, created.value, ref(selectionSource));
        },
    };
}

export function bombardment(skill: Skill) {
    const scheduler = dispatch(skill);

    return (battle: BattleState, source: Lemuen, marks: readonly Marker[]) => {
        const power = resolveAttack(battle, source);
        let delay = secondsToTicks(0.1);

        for (const reference of marks) {
            const current = reference.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                continue;
            }

            const created = projectiles.initialize<
                Dispatch,
                projectiles.Slowable,
                typeof scheduler
            >(battle, {
                definition: scheduler,
                position: position(battle, current),
                side: current.side,
                move: { contributions: [] },
                state: {
                    origin: current.state.origin,
                    selectionSource: source,
                    power,
                    delay,
                    elapsed: 0,
                },
            });
            battle = projectiles.add(created.state, created.value);
            delay += secondsToTicks(0.3);
        }

        return clear(battle, marks);
    };
}

export function clear(battle: BattleState, marks: readonly Marker[]) {
    for (const reference of marks) {
        if (reference.get(battle)?.lifecycle === "ACTIVE") {
            battle = projectiles.remove(battle, reference, "EXPLICIT");
        }
    }

    return battle;
}

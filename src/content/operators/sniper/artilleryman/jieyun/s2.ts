import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { contains } from "../../../../../core/battlefield/map/map.js";
import * as spatial from "../../../../../core/battlefield/spatial/query.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { optional, update, type Unit } from "../../../../../core/unit/index.js";
import {
    roundHit,
    createRelease,
    resetAttack,
    type ReleaseState,
} from "../../../../common/actions/attack.js";
import { towards } from "../../../../common/projectiles/motion.js";
import type { Operator } from "../../../common/unit.js";
import type { Parameters } from "./parameters.js";
import type { Jieyun } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

interface CastRound {
    readonly activation: skills.ActivationRef;
    readonly finishAt: number | null;
}

interface WheelState {
    readonly source: Ref<Operator>;
    readonly selectionSource: Operator;
    readonly cachedAttack: number;
    readonly attackHit: AttackHit;
    readonly destination: WorldPosition;
    readonly expiresAt: number | null;
    readonly flightElapsed: number;
    readonly hits: ReadonlyMap<Ref<Unit>, number>;
    readonly cast: Ref<actions.Execution<ReleaseState<CastRound>>>;
}

const preDelay = 11;
const postDelay = 27;

function slow(skill: Skill): effects.Definition<object, Unit> {
    const id = "jieyun/wheel-slow";

    return {
        id,
        group: { id, type: "EXTEND" },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/slow`,
                        group: null,
                        value: [modifier({ multiplier: skill.moveSpeed })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/slow`),
                ),
            ),
    };
}

function destination(battle: BattleState, source: Operator): WorldPosition {
    const { tile, direction } = source.occupancy;
    if (direction === null) {
        return tile;
    }

    const vector = Direction.vector(direction);

    for (let distance = 3; distance > 0; distance--) {
        const candidate = Vec2.add(tile, Vec2.scale(vector, distance));
        if (contains(battle.battlefield.map, candidate)) {
            return candidate;
        }
    }

    return tile;
}

function createWheel(skill: Skill) {
    const debuff = slow(skill);
    const definition: projectiles.Definition<WheelState, projectiles.Slowable> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_bdhkgt_s2",
        eliminatable: true,
        onTick(battle, self) {
            const identity = ref(self);
            const { expiresAt, destination } = self.state;
            const arrived = expiresAt !== null;
            const delta = projectiles.resolveMoveScale(self);
            const flightElapsed = arrived
                ? self.state.flightElapsed
                : self.state.flightElapsed + delta;
            if (arrived ? battle.tick >= expiresAt : flightElapsed >= secondsToTicks(10)) {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            const moved = arrived
                ? { position: self.position, reached: true }
                : towards(self.position, destination, perSecondToPerTick(11), delta, 0);
            const newlyArrived = !arrived && moved.reached;
            const initialRadius = 1.1;
            const targets = new Set<Ref<Unit>>();
            if (!arrived) {
                const shape = {
                    type: "CIRCLE" as const,
                    radius: initialRadius,
                    offset: [0, 0] as const,
                };

                for (const contact of spatial.sweep(
                    battle.battlefield,
                    shape,
                    self.position,
                    moved.position,
                )) {
                    targets.add(contact.target);
                }
            }
            if (moved.reached) {
                for (const target of spatial.overlap(
                    battle.battlefield,
                    [{ type: "CIRCLE", radius: skill.radius, offset: [0, 0] }],
                    moved.position,
                )) {
                    targets.add(target);
                }
            }

            const hits = new Map([...self.state.hits].filter(([, due]) => due > battle.tick));
            battle = projectiles.update(battle, identity, {
                position: moved.position,
                state: {
                    ...self.state,
                    flightElapsed,
                    expiresAt: newlyArrived
                        ? battle.tick + skill.lingerTicks
                        : self.state.expiresAt,
                    hits,
                },
            });

            for (const target of targets) {
                const current = identity.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (current.state.hits.has(target)) {
                    continue;
                }

                const { source, selectionSource, cachedAttack } = current.state;
                const unit = target.get(battle);
                if (
                    unit === undefined ||
                    !targeting.damage(
                        source.get(battle) ?? selectionSource,
                        (restriction) => restriction === camouflageRestriction,
                    )(battle)(unit) ||
                    !targeting.inCategories(["DEFAULT"])(unit) ||
                    !targeting.inLayers(["GROUND", "AIR"])(unit)
                ) {
                    continue;
                }

                const updatedHits = new Map(current.state.hits);
                updatedHits.set(target, battle.tick + skill.intervalTicks);
                battle = projectiles.update(battle, identity, {
                    state: { ...current.state, hits: updatedHits },
                });
                const receiver = ref(unit);
                battle = effects.install(battle, receiver, debuff, {
                    source: source.get(battle) === undefined ? null : source,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "DEADLINE", tick: battle.tick + skill.slowTicks },
                }).state;

                if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const owner = source.get(battle);
                const request = damage.createRequest({
                    attackHit: current.state.attackHit,
                    source: owner === undefined ? null : source,
                    target: receiver,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power:
                                owner === undefined
                                    ? cachedAttack
                                    : offense.resolveAttack(battle, owner),
                            multiplier: skill.scale,
                        },
                    },
                });
                battle = damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;
            }

            return battle;
        },
        onEnd(battle, self) {
            const { cast } = self.state;
            const execution = cast.get(battle);

            return execution?.lifecycle !== "ACTIVE"
                ? battle
                : actions.setExecutionState(battle, cast, {
                      ...execution.state,
                      round: {
                          ...execution.state.round,
                          data: {
                              ...execution.state.round.data,
                              finishAt: battle.tick + postDelay,
                          },
                      },
                  });
        },
    };

    return (
        battle: BattleState,
        source: Operator,
        cast: Ref<actions.Execution<ReleaseState<CastRound>>>,
        attackHit: AttackHit,
    ) => {
        const created = projectiles.initialize<WheelState, projectiles.Slowable, typeof definition>(
            battle,
            {
                definition,
                side: source.side.value,
                position: source.position,
                move: { contributions: [] },
                state: {
                    source: ref(source),
                    selectionSource: source,
                    attackHit,
                    cachedAttack: offense.resolveAttack(battle, source),
                    destination: destination(battle, source),
                    expiresAt: null,
                    flightElapsed: 0,
                    hits: new Map(),
                    cast,
                },
            },
        );

        return projectiles.add(created.state, created.value);
    };
}

export function createS2(
    skill: Skill,
    normal: { readonly id: string },
    range: Operator["range"]["tiles"],
) {
    const launch = createWheel(skill);
    const action = createRelease<object, CastRound, Jieyun>({
        id: "jieyun/cast-wheel",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)?.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle !== "ACTIVE"
                        ? null
                        : {
                              hitType: "PHYSICAL",
                              timing: {
                                  type: "FIXED",
                                  durationTicks: preDelay,
                                  triggers: [{ type: "RELEASE", offsetTicks: preDelay }],
                              },
                              data: { activation: ref(active), finishAt: null },
                          },
            };
        },
        output: (battle, host, self) =>
            launch(battle, host.get(battle)!, ref(self), roundHit(self.state.round)),
        canFinish: (battle, _host, self) => {
            const { finishAt } = self.state.round.data;

            return finishAt !== null && battle.tick >= finishAt;
        },
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return end.type === "FINISHED"
                ? skills.finish(battle, activation)
                : skills.cancel(battle, activation, end.reason);
        },
    });
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(
                    update(battle, host, setTiles([])),
                    host,
                    "MODE_CHANGED",
                );
                const self = host.get(battle);
                if (
                    self?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const started = actions.start(battle, ref(self.action.actions.get(action)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host, active) {
                const self = host.get(battle)!;
                const execution = self.action.actions.get(action)!.execution;
                if (
                    execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === ref(active)
                ) {
                    battle = actions.cancel(battle, ref(execution), "MODE_CHANGED");
                }

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(update(battle, host, setTiles(range)), host, normal)
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Jieyun>;

    return { action, skill: definition };
}

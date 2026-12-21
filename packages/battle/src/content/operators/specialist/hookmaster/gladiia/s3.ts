import type { State } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { bind } from "../../../../../core/effects/abnormal/index.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import * as attack from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { reportStart } from "../../../../common/actions/timed.js";
import type { Module } from "../traction.js";
import * as volley from "../volley.js";
import { createNormal } from "./attack.js";
import { createNet } from "./net.js";
import type { S3 } from "./parameters.js";
import type { Gladiia } from "./unit.js";
import { createVortex, type Vortex } from "./vortex.js";

interface Chant {
    readonly activation: skills.ActivationRef;
    readonly center: WorldPosition;
}

interface Lasso {
    readonly activation: skills.ActivationRef;
    readonly target: Ref<Unit & Vitality>;
    readonly until: number;
}

const lasso: projectiles.Definition<Lasso> = {
    id: "projectile_chr_glady_s3_1",
    onEnter(battle, self) {
        const { target, activation } = self.state;

        return effects.install(battle, target, bind, {
            source: activation.host,
            scopes: [ref(self), activation],
            expiration: { type: "INFINITE" },
            enabled: true,
            durable: false,
            resistable: false,
        }).state;
    },
    onTick(battle, self) {
        const { target, until } = self.state;

        return battle.tick >= until || !canReceiveHp(battle, target)
            ? projectiles.remove(battle, ref(self), "EXPIRED")
            : battle;
    },
};

interface Aim {
    readonly lasso: Ref<projectiles.Projectile> | null;
    readonly field: Ref<projectiles.Projectile> | null;
    readonly chant: Chant | null;
}

const idle: Aim = { lasso: null, field: null, chant: null };

function select(battle: State, source: Gladiia) {
    const compare = targeting.distance(source.position);
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, resolveRange(source)));

    return topK(candidates, 1, (a, b) => compare(b, a))[0];
}

export function createS3(skill: S3, module: Module) {
    const normal = createNormal();
    const launch = createNet(skill.netForce, module);
    const vortex = createVortex(skill, module);
    const final = attack.createRelease<Aim, Chant & volley.Volley, Gladiia>({
        id: "gladiia/s3-net",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: idle }),
        prepare(battle, _host, self) {
            const { chant } = self.state;
            if (chant?.activation.get(battle)?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: null,
                    data: { ...chant, ...volley.empty },
                    timing: {
                        type: "FIXED",
                        durationTicks: 19,
                        triggers: [{ type: "RELEASE", offsetTicks: 11 }],
                    },
                },
            };
        },
        onStart: reportStart,
        output: (battle, host, self) =>
            launch(battle, host, ref(self), self.state.round.data.center),
        canFinish: volley.canFinish,
        onEnd(battle, _host, self, _action, end) {
            return paidCast.endActivation(
                volley.clear(battle, self),
                self.state.round.data.activation,
                end,
            );
        },
    });

    const opening = attack.createPrepared<object, Chant, Gladiia>({
        id: "gladiia/s3-chant",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            const target = select(battle, source);
            if (!target || active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: [ref(target)],
                    hitType: "ARTS",
                    data: { activation: ref(active), center: target.position },
                    timing: {
                        type: "FIXED",
                        durationTicks: 15,
                        triggers: [{ type: "RELEASE", offsetTicks: 0 }],
                    },
                },
            };
        },
        onStart: attack.faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const { activation, center } = round.data;
            const target = round.targets[0];
            const active = activation.get(battle);
            if (active?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const aim = ref(host.get(battle)!.action.actions.get(final)!);
            if (canReceiveHp(battle, target)) {
                const caught = projectiles.initialize<Lasso, object, typeof lasso>(battle, {
                    definition: lasso,
                    side: host.get(battle)!.side.value,
                    position: center,
                    state: {
                        activation,
                        target,
                        until: active.startedAtTick + skill.durationTicks,
                    },
                });
                battle = actions.setState(caught.state, aim, { ...idle, lasso: ref(caught.value) });
                battle = projectiles.add(battle, caught.value);

                if (
                    ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                    activation.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }
            }

            const source = host.get(battle)!;
            const created = projectiles.initialize<Vortex, object, typeof vortex>(battle, {
                definition: vortex,
                side: source.side.value,
                position: center,
                state: {
                    source: host,
                    activation,
                    attackHit: attack.roundHit(round),
                    nextTick: battle.tick,
                    groundArea: { startsAtTick: battle.tick, origins: [center] },
                },
            });
            battle = actions.setState(created.state, aim, {
                ...aim.get(battle)!.state,
                field: ref(created.value),
                chant: round.data,
            });

            return projectiles.add(battle, created.value);
        },
        onEnd: (battle, _host, self, _action, end) =>
            end.type === "CANCELLED"
                ? skills.cancel(battle, self.state.round.data.activation, end.reason)
                : battle,
    });

    const definition: skills.Definition<object, object, Gladiia> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => !!select(battle, host.get(battle)!),
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

                return paidCast.start(battle, host, ref(self), opening, "INTERRUPTED");
            },
            onTick(battle, host, self) {
                if (battle.tick < self.startedAtTick + skill.durationTicks) {
                    return battle;
                }

                const action = host.get(battle)!.action.actions.get(final)!;
                if (action.execution) {
                    return battle;
                }

                return paidCast.start(battle, host, ref(self), final, "INTERRUPTED");
            },
            onEnd(battle, host, self) {
                const action = host.get(battle)!.action.actions.get(final)!;
                const { field, lasso: catcher } = action.state;
                battle = actions.setState(battle, ref(action), idle);

                if (catcher) {
                    battle = projectiles.remove(battle, catcher, "EXPLICIT");
                }
                if (field) {
                    battle = projectiles.remove(battle, field, "EXPLICIT");
                }

                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    opening,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );

                return paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    final,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
            },
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, opening, final],
            select: (battle: State, self: Gladiia) => ({
                state: battle,
                value: self.skill.activation ? [] : [normal.id],
            }),
        },
    };
}

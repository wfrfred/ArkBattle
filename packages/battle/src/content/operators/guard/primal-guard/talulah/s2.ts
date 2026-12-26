import type { State as BattleState } from "../../../../../core/battle/index.js";
import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    shelter,
    setShelterRatio,
    type ShelterEffect,
} from "../../../../../core/effects/protection/index.js";
import { invisibleRestriction } from "../../../../../core/effects/visibility.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { fromVector, turn } from "../../../../../core/unit/capability/facing/index.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { dealWithSourceApplied } from "../../../../common/actions/damage.js";
import { createRelease } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { hatred } from "../../../../common/targeting.js";
import { strike, type BuffedAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Talulah } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Host = Unit & offense.Offense & vitality.Vitality;

function createStacks(skill: Skill): effects.StackDefinition<object, Host> {
    const id = "talulah/guard-stacks";

    function apply(battle: BattleState, self: effects.StackEffect<object, Host>) {
        const key = `@effect/${self.id}/guard`;

        return update(
            battle,
            self.ref.host,
            compose(
                offense.setAttackContribution({
                    id: key,
                    group: null,
                    value: [modifier({ multiplier: skill.attack * self.stackCount })],
                }),
                vitality.setContribution("defense", {
                    id: key,
                    group: null,
                    value: [modifier({ multiplier: skill.defense * self.stackCount })],
                }),
            ),
        );
    }

    return {
        id,
        group: {
            type: "STACK",
            merge: (current) => current + 1,
            id,
            maxCount: skill.limit,
            maxEffectiveCount: null,
            refreshAtMax: true,
            expirationPolicy: "DECAY",
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onDisable(battle, self) {
            const key = `@effect/${self.id}/guard`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(key),
                    vitality.removeContribution("defense", key),
                ),
            );
        },
    };
}

function eligible(battle: BattleState, source: Talulah) {
    return targeting.damage(source, (restriction) => restriction === invisibleRestriction)(battle);
}

function selectCenter(
    battle: BattleState,
    source: Talulah,
    input: Ref<Unit> | null,
    radius: number,
) {
    const valid = eligible(battle, source);
    const target = input?.get(battle);
    const category = targeting.inCategories(["DEFAULT"]);
    if (
        target &&
        valid(target) &&
        category(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target) &&
        targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }])(target)
    ) {
        return ref(target);
    }

    const blocked = blockedUnits(battle, ref(source))
        .filter(valid)
        .filter(category)
        .find(targeting.inLayers(["GROUND"]));
    if (blocked) {
        return ref(blocked);
    }

    const candidates = all(battle)
        .filter(valid)
        .filter(category)
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, resolveRange(source)));
    const [fallback] = topK(candidates, 1, hatred(battle));

    return fallback ? ref(fallback) : null;
}

interface Input {
    readonly attacker: Ref<Unit> | null;
}

interface Counter {
    readonly activation: skills.ActivationRef;
    readonly center: Ref<Unit> | null;
}

function createCounter(skill: Skill) {
    return createRelease<Input, Counter, Talulah>({
        id: "talulah/counter",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: { attacker: null } }),
        prepare(battle, host, self) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const center = selectCenter(battle, source, self.state.attacker, skill.inputRadius);
            battle = actions.setState(battle, ref(self), { attacker: null });

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: skill.durationTicks,
                        triggers: [
                            {
                                type: "RELEASE",
                                offsetTicks: Math.ceil((skill.durationTicks * 5) / 42),
                            },
                        ],
                    },
                    data: { activation: ref(active), center },
                },
            };
        },
        onStart(battle, host, self) {
            const center = self.state.round.data.center?.get(battle);
            if (!center) {
                return battle;
            }

            const delta = Vec2.sub(center.position, host.get(battle)!.position);
            const direction = fromVector(delta);

            return direction === null || Vec2.dot(delta, delta) <= 0.04
                ? battle
                : turn(battle, host, direction);
        },
        output(battle, host, self) {
            const { round } = self.state;
            const center = round.data.center?.get(battle);
            if (!center) {
                return battle;
            }

            const targets = all(battle)
                .filter(eligible(battle, host.get(battle)!))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(center.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 0.9 },
                    ]),
                )
                .map(ref);

            return strike(battle, host, ref(self), round, targets, skill.scale, (state, request) =>
                dealWithSourceApplied(state, request, {
                    id: `talulah/counter-heal/${self.id}`,
                    priority: 0,
                    accepts: (current, { basis, received }) =>
                        (basis.type === "PHYSICAL" || basis.type === "ARTS") &&
                        received.amount > 0 &&
                        vitality.canReceiveHp(current, host),
                    invoke(current, { received }) {
                        const healed = heal(current, {
                            source: host,
                            target: host,
                            parameters: { power: received.amount, multiplier: skill.healRatio },
                        });

                        return { state: healed.state, value: undefined };
                    },
                }),
            );
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
}

interface Guard {
    readonly protection: Ref<ShelterEffect> | null;
}

export function createS2(skill: Skill) {
    const cast = createCounter(skill);
    const stacks = createStacks(skill);
    const protection = shelter(skill.shelter);
    const buffed: BuffedAttack = {
        scale: skill.buffedScale,
        active: (battle, host) =>
            effects
                .forHost(battle, host)
                .some((self) => self.definition === stacks && self.lifecycle === "ACTIVE"),
    };

    const definition: skills.Definition<object, Guard, Talulah> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter(battle, host, self) {
            const slot = ref(self);
            const action = ref(host.get(battle)!.action.actions.get(cast)!);

            // Shelter participates in this same dispatch. Installing it before the round would mitigate the triggering hit twice.
            return update(
                battle,
                host,
                setHook(decrease.receiving, {
                    id: "talulah/guard",
                    priority: 1000,
                    invoke(state, context, pending) {
                        if (
                            context.type !== "DAMAGE" ||
                            context.request.nature !== "DAMAGE" ||
                            context.request.attackType === "BUFF" ||
                            ("reason" in pending &&
                                pending.reason !== "MISS" &&
                                pending.reason !== "HIT_FAILED")
                        ) {
                            return { state, value: pending };
                        }

                        const attacker = context.request.source ?? context.request.killer;
                        const unit = attacker?.get(state);
                        if (
                            unit &&
                            hasSide(unit) &&
                            unit.side.value === host.get(state)!.side.value
                        ) {
                            return { state, value: pending };
                        }

                        if (!skills.canActivate(state, slot, null)) {
                            return { state, value: pending };
                        }

                        state = actions.setState(state, action, { attacker });
                        const activated = skills.activate(state, slot, null);
                        const reduce =
                            activated.value !== null &&
                            pending.type === "NORMAL" &&
                            (context.basis.type === "PHYSICAL" || context.basis.type === "ARTS");

                        return {
                            state: activated.state,
                            value: reduce
                                ? { ...pending, amount: pending.amount * skill.remainingScale }
                                : pending,
                        };
                    },
                }),
            );
        },
        activation: {
            trigger: "CONTENT",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({ state: { protection: null }, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle = paidCast.start(battle, host, active, cast, "INTERRUPTED");

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const installed = effects.install(battle, host, protection, {
                    source: host,
                    scopes: [active],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                });
                battle = installed.state;

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = skills.setActivationState(battle, active, { protection: installed.value });

                return effects.install(battle, host, stacks, {
                    stackCount: 1,
                    source: host,
                    scopes: [],
                    expiration: effects.duration(skill.stackTicks),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
            onTick(battle, _host, self) {
                const elapsed = battle.tick - self.startedAtTick;
                if (elapsed <= skill.holdTicks || self.state.protection === null) {
                    return battle;
                }

                const ratio =
                    (skill.shelter * Math.max(0, skill.durationTicks - elapsed)) /
                    (skill.durationTicks - skill.holdTicks);

                return setShelterRatio(battle, self.state.protection, ratio);
            },
            onEnd(battle, host, self) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return actions.clearCooldown(
                    battle,
                    ref(source.action.actions.get("normal-attack")!),
                );
            },
        },
    };

    return { cast, skill: definition, buffed };
}

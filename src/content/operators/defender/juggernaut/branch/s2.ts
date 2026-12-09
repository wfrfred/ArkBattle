import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { type State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { allowsEnable, install } from "../../../../../core/effect/index.js";
import { available } from "../../../../../core/lifetime/index.js";
import { tremble } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blockable, blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { all, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    createRelease,
    faceTarget,
    resetAttack,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Operator } from "../../../common/unit.js";
import type { Parameters } from "./parameters.js";

import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";

import type { Branch } from "./unit.js";

import { attackTiming, type createNormal } from "./attack.js";

type S2 = Extract<Parameters["skill"], { type: "S2" }>;

type Host = Operator & skills.SkillCapability & actions.ActionCapability;

interface OpeningState {
    readonly consumed: skills.ActivationRef | null;
}

interface OpeningRound {
    readonly activation: skills.ActivationRef;
}

function applyTremble(battle: BattleState, host: Ref<Unit>, target: Ref<Unit>, ticks: number) {
    const installed = install(battle, target, tremble, {
        source: host,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: { type: "DEADLINE", tick: battle.tick + ticks },
        enabled: true,
    });
    battle = installed.state;
    const current = target.get(battle);
    if (
        current?.lifecycle !== "ACTIVE" ||
        !actions.hasAction(current) ||
        !blockable.hasBlockable(current) ||
        current.blockable.relation === null ||
        installed.value?.get(battle)?.lifecycle !== "ACTIVE"
    ) {
        return battle;
    }

    // This interruption belongs to the actual disarmed_combat buff program,
    // not the basic tremble restriction.
    return actions.cancelForUnit(battle, ref(current), "INTERRUPTED", (state, context) => {
        const effect = installed.value?.get(state);

        return (
            context.self.lifecycle === "ACTIVE" &&
            context.definition.id === context.self.definition.action.engagementAttack &&
            blockable.hasBlockable(context.self) &&
            context.self.blockable.relation !== null &&
            effect?.lifecycle === "ACTIVE" &&
            available(state, ref(effect)) &&
            allowsEnable(state, { self: effect })
        );
    });
}

function createS2Actions(normal: ReturnType<typeof createNormal>, { range, trembleTicks }: S2) {
    const group = attack<Host>({
        id: "branch/s2-group",
        hitType: "PHYSICAL",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        timing: attackTiming(46, 24),
        onStart: faceTarget,
        select(battle, host) {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: melee(
                    battle,
                    self,
                    self.range.tiles,
                    Math.max(1, blocker.resolveCapacity(self.definition.blocker, self.blocker)),
                ),
            };
        },
        output(battle, host, self) {
            const execution = ref(self);

            for (const target of self.state.round.targets) {
                const attacker = host.get(battle);
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    attacker?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                if (!vitality.canReceiveHp(battle, target)) {
                    continue;
                }

                const request = createRequest({
                    attackHit: roundHit(self.state.round),
                    source: host,
                    target,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: offense.resolveAttack(battle, attacker) },
                    },
                });
                battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
            }

            return battle;
        },
    });

    const opening = createRelease<OpeningState, OpeningRound, Host>({
        id: "branch/s2-opening",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { consumed: null } }),
        prepare(battle, host, self) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;
            if (active?.lifecycle !== "ACTIVE" || ref(active) === self.state.consumed) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: null,
                    data: { activation: ref(active) },
                    timing: attackTiming(30, 18),
                },
            };
        },
        onStart(battle, _host, self, action) {
            return actions.setState(battle, action, { consumed: self.state.round.data.activation });
        },
        output(battle, host, self) {
            const execution = ref(self);
            const source = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(range, source.occupancy.direction),
                    ),
                )
                .toArray()
                .map(ref);

            for (const target of targets) {
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }
                if (target.get(battle)?.lifecycle === "ACTIVE") {
                    battle = applyTremble(battle, host, target, trembleTicks);
                }
            }

            return battle;
        },
        onEnd(battle, host, self, action) {
            // End also consumes a round cancelled before its first advance.
            battle = actions.setState(battle, action, {
                consumed: self.state.round.data.activation,
            });
            const unit = host.get(battle)!;

            return actions.setCooldown(
                battle,
                ref(unit.action.actions.get(group)!),
                action.get(battle)!.cooldown,
            );
        },
    });

    return {
        opening,
        group,
        select: (battle: BattleState, self: Unit & Host) => {
            if (actions.hasExecution(battle, ref(self), null)) {
                return { state: battle, value: [] };
            }

            const active = self.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: [normal.id] };
            }

            return {
                state: battle,
                value: [
                    self.action.actions.get(opening)!.state.consumed === ref(active)
                        ? group.id
                        : opening.id,
                ],
            };
        },
    };
}
export function createS2(skill: S2, normal: ReturnType<typeof createNormal>) {
    const { id, sp, cost, durationTicks, defense, attack } = skill;
    const actions = createS2Actions(normal, skill);
    const { opening } = actions;
    const bonus = compose(
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: defense })],
        }),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
    );
    const clear = compose(
        vitality.removeContribution("defense", id),
        offense.removeAttackContribution(id),
    );

    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, opening),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies Definition<object, object, Branch>;

    return { ...actions, skill: definition };
}

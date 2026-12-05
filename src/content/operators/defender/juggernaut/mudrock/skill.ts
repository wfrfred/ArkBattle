import type { State as BattleState } from "../../../../../core/battle/state.js";
import {
    clearCooldown,
    cancel as cancelAction,
    ref as actionRef,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { install, remove, type Effect } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    setActivationState,
    type Definition as SkillDefinition,
} from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { sort } from "../../../../../core/common/collection/order.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { groundDefaultRangeCandidates } from "../../../common/targeting.js";
import {
    type AttackHost,
    type createNormal,
    type createS2 as createS2Action,
    type createS3 as createS3Action,
} from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Mudrock } from "./unit.js";
import { createShelter } from "./shelter.js";

export function createS1({
    id,
    sp,
    cost,
    durationTicks,
    defense,
}: Extract<Parameters["skill"], { type: "S1" }>) {
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, bonus),
            onEnd: (battle, host) => update(battle, host, clear),
        },
    } satisfies SkillDefinition<object, object, Mudrock>;
}

export function createS2(
    { id, range, sp, cost }: Extract<Parameters["skill"], { type: "S2" }>,
    normalAttack: ReturnType<typeof createNormal>,
    action: ReturnType<typeof createS2Action>,
) {
    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts(battle, host) {
                const unit = host.get(battle);

                return (
                    unit !== undefined &&
                    groundDefaultRangeCandidates(battle, unit, range).some(() => true)
                );
            },
            onStart(state, host) {
                const unit = host.get(state);
                if (unit === undefined) {
                    return state;
                }

                const execution = unit.action.actions.get(normalAttack)?.execution;
                if (execution !== undefined && execution !== null) {
                    state = cancelAction(state, actionRef(execution), "INTERRUPTED");
                }

                const current = host.get(state);
                if (current?.lifecycle !== "ACTIVE") {
                    return state;
                }

                state = clearCooldown(state, actionRef(current.action.actions.get(normalAttack)!));
                state = clearCooldown(state, actionRef(current.action.actions.get(action)!));

                return state;
            },
        },
    } satisfies SkillDefinition<object, object, ActionCapability & AttackHost>;
}

type S3State =
    | { readonly phase: "SHELTER"; readonly effect: Ref<Effect> | null }
    | { readonly phase: "AWAKE" };

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    normal: ReturnType<typeof createNormal>,
    special: ReturnType<typeof createS3Action>,
) {
    const {
        id,
        range,
        sp,
        cost,
        shelterTicks,
        durationTicks,
        attack,
        defense,
        interval,
        stunTicks,
    } = skill;
    const shelter = createShelter(skill);
    const bonus = compose(
        compose(
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: attack })],
            }),
            vitality.setContribution("defense", {
                id,
                group: null,
                value: [modifier({ multiplier: defense })],
            }),
        ),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ multiplier: interval })],
        }),
    );
    const clear = compose(
        compose(offense.removeAttackContribution(id), vitality.removeContribution("defense", id)),
        actions.removeIntervalContribution(id),
    );

    const definition: SkillDefinition<object, S3State, Mudrock> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({
                state: { phase: "SHELTER", effect: null },
                duration: { type: "TIME", durationTicks },
            }),
            onStart(battle, host, self) {
                const identity = ref(self);
                const installed = install(battle, host, shelter, {
                    source: host,
                    scopes: [identity],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                });
                battle = installed.state;

                return identity.get(battle)?.lifecycle === "ACTIVE"
                    ? setActivationState(battle, identity, {
                          phase: "SHELTER",
                          effect: installed.value,
                      })
                    : battle;
            },
            onTick(battle, host, self) {
                if (
                    self.state.phase !== "SHELTER" ||
                    battle.tick < self.startedAtTick + shelterTicks
                ) {
                    return battle;
                }

                const identity = ref(self);
                battle = setActivationState(battle, identity, { phase: "AWAKE" });

                if (self.state.effect !== null) {
                    battle = remove(battle, self.state.effect);
                }
                if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = resetAttack(update(battle, host, bonus), host, special);
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const targets = sort(
                    groundDefaultRangeCandidates(battle, source, range),
                    (left, right) => left.ref.id - right.ref.id,
                ).map(ref);

                for (const target of targets) {
                    if (
                        identity.get(battle)?.lifecycle !== "ACTIVE" ||
                        host.get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }

                    const enemy = target.get(battle);
                    if (enemy?.lifecycle !== "ACTIVE" || !vitality.isAlive(enemy)) {
                        continue;
                    }

                    battle = install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        resistable: true,
                        expiration: {
                            type: "DURATION",
                            duration: stunTicks,
                            remaining: stunTicks,
                            rate: [],
                        },
                        enabled: true,
                    }).state;
                }

                return battle;
            },
            onEnd(battle, host, self) {
                if (self.state.phase === "AWAKE") {
                    return resetAttack(update(battle, host, clear), host, normal);
                }

                return self.state.effect === null ? battle : resetAttack(battle, host, normal);
            },
        },
    };

    return {
        definition,
        select: (battle: BattleState, self: Mudrock) => {
            const active = self.skill.activation;
            if (active === null) {
                return { state: battle, value: [normal.id] };
            }

            return {
                state: battle,
                value:
                    active.lifecycle === "ACTIVE" && (active.state as S3State).phase === "AWAKE"
                        ? [special.id]
                        : [],
            };
        },
    };
}

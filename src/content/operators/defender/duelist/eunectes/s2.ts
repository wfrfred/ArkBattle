import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker, type Relation } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update, setHook, removeHook } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Eunectes } from "./unit.js";

type Stuns = ReadonlyMap<Relation, Ref<effects.Effect>>;

function immobilize(
    battle: BattleState,
    active: Ref<skills.Activation<Stuns>>,
    relation: Relation,
) {
    if (
        active.get(battle)?.lifecycle !== "ACTIVE" ||
        relation.blocked.get(battle)?.blockable.relation !== relation
    ) {
        return battle;
    }

    const installed = effects.install(battle, relation.blocked, stun, {
        source: relation.blocker,
        scopes: [active],
        resistable: false,
        durable: false,
        enabled: true,
        expiration: { type: "INFINITE" },
    });
    battle = installed.state;

    if (installed.value === null) {
        return battle;
    }

    const current = active.get(battle);
    if (
        current?.lifecycle !== "ACTIVE" ||
        relation.blocked.get(battle)?.blockable.relation !== relation
    ) {
        return effects.remove(battle, installed.value);
    }

    return skills.setActivationState(
        battle,
        active,
        new Map(current.state).set(relation, installed.value),
    );
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const { id, sp, cost } = skill;
    const attack = createAttack("eunectes/s2-attack", 48, 19);
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
    );
    const clear = compose(
        removeHook(blocker.acquired, id),
        removeHook(blocker.released, id),
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
    );
    const definition: skills.Definition<object, Stuns, Eunectes> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: new Map(),
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = resetAttack(battle, host, attack);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(
                        bonus,
                        setHook(blocker.acquired, {
                            id,
                            priority: 0,
                            invoke: (battle, { relation }) => ({
                                state: immobilize(battle, active, relation),
                                value: undefined,
                            }),
                        }),
                        setHook(blocker.released, {
                            id,
                            priority: 0,
                            invoke(battle, { relation }) {
                                const current = active.get(battle);
                                const child = current?.state.get(relation);
                                if (current?.lifecycle === "ACTIVE" && child !== undefined) {
                                    const remaining = new Map(current.state);
                                    remaining.delete(relation);
                                    battle = skills.setActivationState(battle, active, remaining);
                                    battle = effects.remove(battle, child, "BLOCKING_CHANGED");
                                }

                                return { state: battle, value: undefined };
                            },
                        }),
                    ),
                );

                for (const relation of host.get(battle)!.blocker.relations) {
                    battle = immobilize(battle, active, relation);
                }

                return battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    };

    return { attack, skill: definition };
}

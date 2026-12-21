import { applyAdjustment } from "arkbattle/core/battle/resource/hp/adjustment/index.js";
import {
    triggerBranch,
    type Definition as Schedule,
    type Operation,
    type UnitDefinition,
} from "arkbattle/core/battle/schedule/index.js";
import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import * as effects from "arkbattle/core/effect/index.js";
import { entered, ref, type Unit } from "arkbattle/core/unit/index.js";
import {
    living,
    lossCommitted,
    type Vitality,
} from "arkbattle/core/unit/capability/vitality/index.js";

export const pairBranch = "boss_battle_multi_player";

type Boss = Unit & Vitality;
interface Pool {
    readonly loss: number;
    readonly members: readonly Ref<Boss>[];
}

const sharedHealth: effects.Definition<Pool, null> = {
    id: "sandbox/boss-pair",
    group: null,
    initialize: () => ({ loss: 0, members: [] }),
};

function pool(battle: BattleState) {
    const active = effects
        .forHost(battle, null)
        .find((effect) => effect.definition === sharedHealth);
    return active && effects.get(battle, ref(active), sharedHealth);
}

export function startPair(schedule: Schedule): Schedule {
    const wave = schedule.waves[0]!;
    const fragment = wave.fragments[0]!;
    const start: Operation = {
        atTick: 0,
        order: -1,
        execute(battle) {
            const { state } = effects.install(battle, null, sharedHealth, {
                source: null,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            });
            return { state: triggerBranch(state, pairBranch, false), value: true };
        },
    };
    return {
        ...schedule,
        waves: [{ ...wave, fragments: [{ ...fragment, entries: [start, ...fragment.entries] }] }],
    };
}

function synchronize(battle: BattleState, target: Ref<Boss>, hp: number): BattleState {
    const unit = target.get(battle);
    if (!unit || !living(unit) || unit.vitality.health.hp <= hp) {
        return battle;
    }
    return applyAdjustment(battle, {
        source: null,
        killer: null,
        target,
        delta: hp - unit.vitality.health.hp,
    }).state;
}

export function pairedBoss(definition: UnitDefinition, maxHp: number): UnitDefinition {
    const hooks = definition.hooks
        .set(entered, {
            id: sharedHealth.id,
            priority: 0,
            invoke(battle, self) {
                const pair = pool(battle);
                if (pair && living(self)) {
                    const members = [...pair.state.members, ref(self)];
                    battle = effects.setState(battle, ref(pair), { ...pair.state, members });
                    battle = synchronize(battle, ref(self), maxHp - pair.state.loss);
                }
                return { state: battle, value: undefined };
            },
        })
        .set(lossCommitted, {
            id: sharedHealth.id,
            priority: 0,
            invoke(battle, context) {
                // Both members can take damage before either callback returns. Count each hit once.
                if (context.type === "DAMAGE" && context.application.hpLoss > 0) {
                    const pair = pool(battle)!;
                    const loss = Math.min(maxHp, pair.state.loss + context.application.hpLoss);
                    battle = effects.setState(battle, ref(pair), { ...pair.state, loss });
                    for (const member of pair.state.members) {
                        battle = synchronize(battle, member, maxHp - loss);
                    }
                }
                return { state: battle, value: undefined };
            },
        });
    return { ...definition, hooks };
}

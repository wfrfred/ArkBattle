import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { resolveApplyWay } from "../../../../../core/unit/capability/action/index.js";
import { getRecovery, hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type Poison = NonNullable<Parameters["poison"]>;

type Victim = Unit & Vitality;

interface State {
    readonly installedAt: number;
    readonly timer: PeriodicTimer;
    readonly count: number;
}

export type Attachment = (
    battle: BattleState,
    source: Ref<Unit>,
    target: Ref<Victim>,
) => BattleState;

const markId = "thorns/corrosion-mark";
const bySource = (_battle: BattleState, source: Ref<Unit> | null) => source;

function poisonDamage(poison: Poison) {
    const power = (target: Victim) => {
        const way = resolveApplyWay(target);

        return way === "RANGED" || way === "ALL" ? poison.ranged : poison.normal;
    };
    if (poison.type === "NEURAL") {
        return (target: Victim): damage.ParametersInput =>
            hasElemental(target) && getRecovery(target)?.type === "NEURAL"
                ? {
                      type: "ELEMENTAL",
                      attack: { power: power(target), multiplier: poison.burstScale },
                  }
                : { type: "ARTS", attack: { power: power(target) } };
    }

    return (target: Victim, count: number): damage.ParametersInput => ({
        type: "ARTS",
        attack: { power: power(target), multiplier: count },
    });
}

function corrosion(
    poison: Poison,
    group: NonNullable<effects.Definition["group"]>,
): effects.Definition<State, Victim> {
    const parameters = poisonDamage(poison);
    const marked =
        poison.type === "STACKING"
            ? (battle: BattleState, target: Ref<Victim>) =>
                  effects
                      .forHost(battle, target)
                      .some(
                          (effect) =>
                              effect.definition.id === markId && effect.lifecycle === "ACTIVE",
                      )
            : null;

    return {
        id: group.id,
        group,
        initialize: (battle) => ({
            installedAt: battle.tick,
            timer: periodic(TICKS_PER_SECOND),
            count: 1,
        }),
        onTick(battle, self) {
            if (battle.tick === self.state.installedAt) {
                return battle;
            }

            const { timer, triggered } = advance(self.state.timer, 1);
            battle = effects.setState(battle, ref(self), { ...self.state, timer });

            if (!triggered) {
                return battle;
            }

            const target = self.ref.host;
            if (marked !== null && !marked(battle, target)) {
                return effects.remove(battle, ref(self));
            }

            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const source = self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null;
            const request = damage.createRequest({
                source,
                killer: self.source,
                target,
                applyWay: "NONE",
                attackType: "BUFF",
                attackHit: null,
                parameters: parameters(receiver, self.state.count),
            });
            const formula = damage.formula(battle, request, source, {
                exclude: [[damage.sourceFormula, null]],
            });

            return damage.apply(damage.output(formula)).state;
        },
    };
}

function stacking(poison: Extract<Poison, { type: "STACKING" }>): Attachment {
    const counter = corrosion(poison, {
        id: "thorns/corrosion-count",
        type: "UNIQUE",
        partition: bySource,
    });
    const mark: effects.Definition<object, Victim> = {
        id: markId,
        group: null,
        initialize: () => ({}),
        onInstall(battle, self) {
            const existing = effects
                .forHost(battle, self.ref.host)
                .find(
                    (effect) =>
                        effect.definition === counter &&
                        effect.source === self.source &&
                        effect.lifecycle !== "ENDING",
                );
            if (existing === undefined) {
                return battle;
            }

            const current = effects.get(battle, ref(existing), counter)!;

            return effects.setState(battle, ref(current), {
                ...current.state,
                count: Math.min(poison.limit, current.state.count + 1),
            });
        },
    };

    return (battle, source, target) => {
        const initial: effects.Initial = {
            source,
            scopes: [],
            enabled: true,
            durable: false,
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + poison.durationTicks },
        };
        battle = effects.install(battle, target, mark, initial).state;

        return effects.install(battle, target, counter, {
            ...initial,
            expiration: { type: "INFINITE" },
        }).state;
    };
}

export function createPoison(poison: Parameters["poison"]): Attachment | null {
    if (poison === null) {
        return null;
    }
    if (poison.type === "STACKING") {
        return stacking(poison);
    }

    const definition = corrosion(
        poison,
        poison.type === "BASIC"
            ? { id: "thorns/corrosion", type: "EXTEND", partition: bySource }
            : { id: "thorns/neural-corrosion", type: "EXTEND" },
    );

    return (battle, source, target) =>
        effects.install(battle, target, definition, {
            source,
            scopes: [],
            enabled: true,
            durable: false,
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + poison.durationTicks },
        }).state;
}

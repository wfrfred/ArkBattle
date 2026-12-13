import type { State as BattleState } from "../../../core/battle/index.js";
import type { Contribution } from "../../../core/common/contribution.js";
import { create as modifier, type Modifier } from "../../../core/common/modifier.js";
import type { Ref } from "../../../core/common/ref.js";
import * as effects from "../../../core/effect/index.js";
import * as attribute from "../../../core/effects/attribute.js";
import type { Lifetime } from "../../../core/lifetime/index.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import * as offense from "../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../core/unit/capability/vitality/index.js";
import { ref, update, type Change, type Unit } from "../../../core/unit/index.js";

export interface Steal {
    readonly apply: (
        battle: BattleState,
        source: Ref<Unit>,
        target: Ref<Unit>,
        scopes: readonly Ref<Lifetime>[],
    ) => BattleState;
    readonly clear: (battle: BattleState, source: Ref<Unit>) => BattleState;
}

interface State {
    readonly total: number;
}

const infinite = {
    expiration: { type: "INFINITE" },
    enabled: true,
    durable: false,
    resistable: false,
} as const;

function create<H extends Unit>(
    id: string,
    amount: number,
    limit: number,
    resolveHost: (unit: Unit) => effects.HostRef<H> | null,
    penalty: (amount: number) => effects.Definition<object, H>,
    set: (entry: Contribution<readonly Modifier[]>) => Change<H>,
    remove: (id: string) => Change<H>,
): Steal {
    function bonus(self: effects.Effect<State, H>, total = self.state.total) {
        return set({
            id: `@effect/${self.id}/gain`,
            group: null,
            value: [modifier({ finalAddition: total })],
        });
    }

    const holder: effects.Definition<State, H> = {
        id,
        group: { type: "UNIQUE", id },
        initialize: () => ({ total: 0 }),
        onEnable: (battle, self) => update(battle, self.ref.host, bonus(self)),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, remove(`@effect/${self.id}/gain`)),
    };

    function find(battle: BattleState, source: Ref<Unit>) {
        return effects
            .forHost(battle, source)
            .find((effect) => effect.definition === holder && effect.lifecycle !== "ENDING");
    }

    return {
        apply(battle, source, target, scopes) {
            const thief = source.get(battle);
            const victim = target.get(battle);
            if (thief?.lifecycle !== "ACTIVE" || victim?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const thiefRef = resolveHost(thief);
            const victimRef = resolveHost(victim);
            if (thiefRef === null) {
                return battle;
            }

            const existing = find(battle, source);
            let owner = existing && ref(existing);
            if (owner === undefined) {
                const installed = effects.install(battle, thiefRef, holder, {
                    ...infinite,
                    source,
                    scopes,
                });
                battle = installed.state;
                owner = installed.value ?? undefined;
            }

            const self = owner && effects.get(battle, owner, holder);
            if (self?.lifecycle !== "ACTIVE" || target.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const total = Math.min(limit, self.state.total + amount);
            if (total !== self.state.total) {
                battle = effects.setState(battle, ref(self), { total });
                battle = update(battle, self.ref.host, bonus(self, total));
            }
            if (victimRef === null) {
                return battle;
            }

            // 每个目标的累计值独立于来源的总收益，目标退场不回扣自身加值。
            const previous = effects
                .forHost(battle, target)
                .find(
                    (effect) =>
                        effect.lifecycle !== "ENDING" &&
                        "stolenBy" in effect.definition &&
                        effect.definition.stolenBy === ref(self),
                );
            const taken = previous?.groupPriority ?? 0;
            if (taken >= limit) {
                return battle;
            }

            const next = Math.min(limit, taken + amount);
            if (previous !== undefined) {
                battle = effects.remove(battle, ref(previous), "REPLACED");
            }

            const definition = { ...penalty(next), stolenBy: ref(self) };

            return effects.install(battle, victimRef, definition, {
                ...infinite,
                source,
                scopes: [ref(self)],
            }).state;
        },
        clear(battle, source) {
            const self = find(battle, source);

            return self === undefined ? battle : effects.remove(battle, ref(self));
        },
    };
}

export function createAttack(id: string, amount: number, limit: number): Steal {
    return create<Unit & offense.Offense>(
        id,
        amount,
        limit,
        (unit) => (offense.hasOffense(unit) ? ref(unit) : null),
        attribute.stealAttackTarget,
        offense.setAttackContribution,
        offense.removeAttackContribution,
    );
}

export function createDefense(id: string, amount: number, limit: number): Steal {
    return create<Unit & vitality.Vitality>(
        id,
        amount,
        limit,
        (unit) => (vitality.hasVitality(unit) ? ref(unit) : null),
        attribute.stealDefenseTarget,
        (entry) => vitality.setContribution("defense", entry),
        (key) => vitality.removeContribution("defense", key),
    );
}

export function createAttackSpeed(id: string, amount: number, limit: number): Steal {
    return create<Unit & actions.ActionCapability>(
        id,
        amount,
        limit,
        (unit) => (actions.hasAction(unit) ? ref(unit) : null),
        attribute.stealAttackSpeedTarget,
        actions.setSpeedContribution,
        actions.removeSpeedContribution,
    );
}

export function createMaxHp(id: string, amount: number, limit: number): Steal {
    return create<Unit & vitality.Vitality>(
        id,
        amount,
        limit,
        (unit) => (vitality.hasVitality(unit) ? ref(unit) : null),
        attribute.stealMaxHpTarget,
        vitality.setMaxHpContribution,
        vitality.removeMaxHpContribution,
    );
}

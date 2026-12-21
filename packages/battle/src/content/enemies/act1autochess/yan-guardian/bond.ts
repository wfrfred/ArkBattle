import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import * as modifier from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import { install, type Definition } from "../../../../core/effect/index.js";
import { Hooks, key } from "../../../../core/hook.js";
import {
    hasOffense,
    removeAttackContribution,
    resolveAttack,
    setAttackContribution,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import {
    living,
    removeMaxHpContribution,
    resolveMaxHp,
    setMaxHpContribution,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";

export interface YanBond {
    readonly mode: 1 | 2;
    readonly members: readonly Ref<Unit & Offense & Vitality>[];
    readonly attackScale: number;
    readonly damageTakenScale: number;
}

const id = "yan-guardian/bond";
const bond = key<YanBond & { readonly id: string }, Unit>(id);

export function yanBond(options: YanBond): Hooks {
    if (![1, 2].includes(options.mode)) {
        throw new TypeError("unsupported yan guardian mode");
    }

    assertNonnegativeNumber(options.attackScale, "yan attack scale");
    assertNonnegativeNumber(options.damageTakenScale, "yan damage taken scale");

    return Hooks.empty().set(bond, { ...options, id });
}

export function mode(self: Unit): 1 | 2 {
    return self.hooks.find(bond, id)?.mode ?? 1;
}

type Host = Unit & Offense & Vitality;

function gathered(
    members: YanBond["members"],
    scale: number,
): Definition<{ attack: number; maxHp: number }, Host> {
    return {
        id: "yan-guardian/gathered",
        group: null,
        initialize(battle) {
            let attack = 0;
            let maxHp = 0;

            for (const member of members) {
                const current = member.get(battle);
                if (current && living(current) && isPresent(current)) {
                    attack += resolveAttack(battle, current);
                    maxHp += resolveMaxHp(current.definition.vitality, current.vitality);
                }
            }

            return { attack: attack * scale, maxHp: maxHp * scale };
        },
        onEnable(battle, self) {
            const id = `@effect/${self.id}/gathered`;

            return update(
                battle,
                self.ref.host,
                compose(
                    setAttackContribution({
                        id,
                        group: null,
                        value: [modifier.create({ finalAddition: self.state.attack })],
                    }),
                    setMaxHpContribution({
                        id,
                        group: null,
                        value: [modifier.create({ finalAddition: self.state.maxHp })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/gathered`;

            return update(
                battle,
                self.ref.host,
                compose(removeAttackContribution(id), removeMaxHpContribution(id)),
            );
        },
    };
}

function reinforcement({ attackScale, damageTakenScale }: YanBond): Definition<object, Host> {
    return {
        id: "yan-guardian/reinforcement",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/reinforcement`;

            return update(
                battle,
                self.ref.host,
                compose(
                    setAttackContribution({
                        id,
                        group: null,
                        value: [modifier.create({ finalScaler: attackScale })],
                    }),
                    setHook(receiving, {
                        id,
                        priority: 0,
                        invoke: (state, context, pending) => ({
                            state,
                            value:
                                context.type === "DAMAGE" &&
                                context.request.nature !== "LOSS" &&
                                pending.type === "NORMAL"
                                    ? { ...pending, amount: pending.amount * damageTakenScale }
                                    : pending,
                        }),
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/reinforcement`;

            return update(
                battle,
                self.ref.host,
                compose(removeAttackContribution(id), removeHook(receiving, id)),
            );
        },
    };
}

export function gather(scale: number): Hooks {
    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            const input = self.hooks.find(bond, id);
            if (!input || !hasOffense(self) || !living(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            } as const;
            if (input.members.length > 0) {
                battle = install(battle, host, gathered(input.members, scale), initial).state;
            }
            if (input.attackScale !== 1 || input.damageTakenScale !== 1) {
                battle = install(battle, host, reinforcement(input), initial).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

import type { State } from "../../../../../core/battle/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { ref, update, type Unit } from "../../../../../core/unit/index.js";
import { activeOwner, type Owner } from "../../../common/summon-owner.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & offense.Offense;

export function mastery(talent: Parameters["mastery"], owner: Owner | null) {
    if (talent === null) {
        return Hooks.empty();
    }

    const id = "dusk/mastery";
    const { attack, limit } = talent;

    function apply(battle: State, self: effects.StackEffect<object, Host>) {
        return update(
            battle,
            self.ref.host,
            offense.setAttackContribution({
                id: `@effect/${self.id}/attack`,
                group: null,
                value: [modifier({ multiplier: attack * self.stackCount })],
            }),
        );
    }

    const stacks: effects.StackDefinition<object, Host> = {
        id,
        group: {
            type: "STACK",
            merge: (current) => current + 1,
            id,
            maxCount: limit,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: apply,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
    const resolveOwner = owner === null ? null : activeOwner(owner);

    function grant(battle: State, recipient: Ref<Unit>) {
        const source = recipient.get(battle);
        if (source?.lifecycle !== "ACTIVE" || !offense.hasOffense(source)) {
            return battle;
        }

        const host = ref(source);

        return effects.install(battle, host, stacks, {
            stackCount: 1,
            source: host,
            scopes: [],
            enabled: true,
            durable: true,
            resistable: false,
            expiration: { type: "INFINITE" },
        }).state;
    }

    return Hooks.empty().set(targetKilled, {
        id,
        priority: 0,
        invoke(battle, { killer, unit }) {
            const host = resolveOwner === null ? killer : resolveOwner(battle);

            return {
                state: !host || killer === ref(unit) ? battle : grant(battle, host),
                value: undefined,
            };
        },
    });
}

import type { State } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide, side } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasElemental,
    recoveryStarted,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasRange, resolveRange } from "../../../../../core/unit/capability/range/index.js";
import {
    compose,
    entered,
    ref,
    update,
    setHook,
    removeHook,
    type Unit,
} from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & offense.Offense & actions.ActionCapability;

function stacks({
    attack,
    limit,
    global,
}: NonNullable<Parameters["key"]>): effects.StackDefinition<object, Host> {
    const id = "nymph/key";

    function grant(battle: State, self: effects.StackEffect<object, Host>) {
        const host = self.ref.host;
        const bonus = `@effect/${self.id}/key`;
        battle = update(
            battle,
            host,
            offense.setAttackContribution({
                id: bonus,
                group: null,
                value: [modifier({ multiplier: attack * self.stackCount })],
            }),
        );

        return global && self.stackCount >= global.threshold
            ? update(
                  battle,
                  host,
                  actions.setSpeedContribution({
                      id: bonus,
                      group: null,
                      value: [modifier({ addition: global.speed })],
                  }),
              )
            : battle;
    }

    return {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: limit,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: grant,
        onStackChange: grant,
        onDisable(battle, self) {
            const bonus = `@effect/${self.id}/key`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(bonus),
                    actions.removeSpeedContribution(bonus),
                ),
            );
        },
    };
}

export function key(talent: Parameters["key"]) {
    if (!talent) {
        return Hooks.empty();
    }

    const bonus = stacks(talent);
    const { global } = talent;

    function collect(battle: State, owner: Ref<Unit>, target: Unit) {
        const source = owner.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            !hasSide(source) ||
            !offense.hasOffense(source) ||
            !actions.hasAction(source)
        ) {
            return battle;
        }
        if (
            !targeting.damage(source)(battle)(target) ||
            !targeting.inCategories(["DEFAULT"])(target) ||
            !targeting.inLayers(["GROUND", "AIR"])(target)
        ) {
            return battle;
        }
        if (
            !global &&
            (!hasRange(source) ||
                !hasOccupancy(source) ||
                !targeting.inRange(source.position, resolveRange(source))(target))
        ) {
            return battle;
        }

        return effects.install(battle, ref(source), bonus, {
            stackCount: 1,
            source: owner,
            scopes: [],
            enabled: true,
            durable: false,
            resistable: false,
            expiration: { type: "INFINITE" },
        }).state;
    }

    const aura = entryAura<object, Elemental>(
        "nymph/key-aura",
        {
            id: "nymph/key-listener",
            group: null,
            initialize: () => ({}),
            onEnable(battle, self) {
                return update(
                    battle,
                    self.ref.host,
                    setHook(recoveryStarted, {
                        id: `@effect/${self.id}/key`,
                        priority: 0,
                        accepts: (_battle, { event }) => event.type === "NECROSIS",
                        invoke(battle, { host }) {
                            const target = host.get(battle);
                            if (target) {
                                battle = collect(battle, self.source!, target);
                            }

                            return { state: battle, value: undefined };
                        },
                    }),
                );
            },
            onDisable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    removeHook(recoveryStarted, `@effect/${self.id}/key`),
                ),
        },
        (_battle, _source, target): target is Unit & Elemental =>
            hasElemental(target) && side("ENEMY")(target),
    );

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke: (battle, self) => ({
            state: effects.install(battle, ref(self), aura, {
                source: ref(self),
                scopes: [],
                enabled: true,
                durable: true,
                resistable: false,
                expiration: { type: "INFINITE" },
            }).state,
            value: undefined,
        }),
    });
}

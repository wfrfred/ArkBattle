import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { side, hasSide } from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { entryAura } from "../../../common/aura.js";
import { hasBloodsuckerMark } from "../../mechanics/bloodline/bloodsucker.js";
import type { Parameters } from "./parameters.js";

type Stack = effects.StackEffect<object, Unit & offense.Offense>;

export function hatred({ attackBonus, limit }: Parameters) {
    const id = "sarkaz-bloodline-hatred/attack";

    function refresh(battle: BattleState, self: Stack) {
        return update(
            battle,
            self.ref.host,
            offense.setAttackContribution({
                id: `@effect/${self.id}/attack`,
                group: null,
                value: [modifier({ multiplier: attackBonus * effects.stacks(self) })],
            }),
        );
    }

    const boost: effects.StackDefinition<object, Unit & offense.Offense> = {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: null,
            maxEffectiveCount: limit,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: refresh,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? refresh(battle, self) : battle,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
    const link: effects.Definition<{ readonly stack: Ref<Stack> | null }, Unit> = {
        id: "sarkaz-bloodline-hatred/link",
        group: null,
        initialize: () => ({ stack: null }),
        onInstall(battle, self) {
            const source = self.source?.get(battle);
            if (source === undefined || !offense.hasOffense(source)) {
                return battle;
            }

            const host = ref(source);
            const { state, value: stack } = effects.install(battle, host, boost, {
                stackCount: 1,
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            });
            if (stack === null) {
                return state;
            }

            return ref(self).get(state)?.lifecycle === "INSTALLING"
                ? effects.setState(state, ref(self), { stack })
                : effects.decreaseStack(state, stack, 1);
        },
        onEnd: (battle, self) =>
            self.state.stack === null ? battle : effects.decreaseStack(battle, self.state.stack, 1),
    };
    const aura = entryAura(
        "sarkaz-bloodline-hatred/aura",
        link,
        (battle, source, target): target is Unit =>
            hasSide(source) &&
            side(source.side.value)(target) &&
            living(target) &&
            targeting.inLayers(["GROUND"])(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            allowsRestrictions(battle, source)(target) &&
            hasBloodsuckerMark(battle, target),
    );

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);

            return {
                state: effects.install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    expiration: { type: "INFINITE" },
                    durable: true,
                    resistable: false,
                }).state,
                value: undefined,
            };
        },
    });
}

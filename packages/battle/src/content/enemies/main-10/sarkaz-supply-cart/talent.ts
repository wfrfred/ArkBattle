import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceable } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import { hasSide, side } from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { entryAura } from "../../../common/aura.js";
import { deal } from "../../common/elemental-damage.js";
import { hasBloodsuckerMark } from "../../mechanics/bloodline/bloodsucker.js";
import { enemyId, type Parameters } from "./parameters.js";

type Recipient = Unit & offense.Offense;

type Stack = effects.StackEffect<object, Recipient>;

export function supply({ id, attackBonus, elementRatio, limit }: Parameters) {
    const key = id === enemyId ? "sarkaz-supply-cart/supply" : "sarkaz-supply-cart/upgraded-supply";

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

    const boost: effects.StackDefinition<object, Recipient> = {
        id: key,
        group: {
            type: "STACK",
            merge: (current) => current + 1,
            id: key,
            maxCount: null,
            maxEffectiveCount: limit,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            const stack = ref(self);

            return update(
                refresh(battle, self),
                host,
                setHook(damage.sourceFormula, {
                    id: `@effect/${self.id}/necrosis`,
                    priority: 0,
                    invoke(battle, { request }, value) {
                        const current = stack.get(battle);
                        const source = host.get(battle);
                        if (current?.lifecycle === "ACTIVE" && source !== undefined) {
                            battle = deal(
                                battle,
                                host,
                                request.target,
                                "NECROSIS",
                                offense.resolveAttack(battle, source) *
                                    elementRatio *
                                    effects.stacks(current),
                            );
                        }

                        return { state: battle, value };
                    },
                }),
            );
        },
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? refresh(battle, self) : battle,
        onDisable(battle, self) {
            const host = self.ref.host;
            battle = update(
                battle,
                host,
                removeHook(damage.sourceFormula, `@effect/${self.id}/necrosis`),
            );

            return update(
                battle,
                host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            );
        },
    };

    // 同级光环仅一份生效，每个来源进入和离开仍各自增减一层。
    const link: effects.Definition<{ readonly stack: Ref<Stack> | null }, Recipient> = {
        id: `${key}/link`,
        group: { id: `${key}/link`, type: "DEFAULT", priority: 0 },
        initialize: () => ({ stack: null }),
        onInstall(battle, self) {
            const result = effects.install(battle, self.ref.host, boost, {
                stackCount: 1,
                source: self.ref.host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            });

            const link = ref(self);
            if (result.value === null) {
                return result.state;
            }
            if (link.get(result.state)?.lifecycle !== "INSTALLING") {
                return effects.decreaseStack(result.state, result.value, 1);
            }

            return effects.setState(result.state, link, { stack: result.value });
        },
        onEnd: (battle, self) =>
            self.state.stack === null ? battle : effects.decreaseStack(battle, self.state.stack, 1),
    };

    const aura = silenceable(
        entryAura(
            `${key}/aura`,
            link,
            (battle, source, target): target is Recipient =>
                hasSide(source) &&
                side(source.side.value)(target) &&
                living(target) &&
                offense.hasOffense(target) &&
                targeting.inLayers(["GROUND"])(target) &&
                targeting.inCategories(["DEFAULT"])(target) &&
                allowsRestrictions(battle, source)(target) &&
                hasBloodsuckerMark(battle, target),
        ),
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
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state,
                value: undefined,
            };
        },
    });
}

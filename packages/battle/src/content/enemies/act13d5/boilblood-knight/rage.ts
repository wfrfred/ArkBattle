import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasSide, side } from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    removing,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { entryAura } from "../../../common/aura.js";
import { createBlockerAttack } from "../../common/attack.js";
import type { Parameters } from "./parameters.js";

type Knight = Unit & actions.ActionCapability & offense.Offense;

export function rage({ attackBonus, speedBonus, threshold }: Parameters) {
    const id = "boilblood-knight/enhance";
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 60,
        releaseTicks: 30,
        maxScale: 1,
    });

    function apply(battle: BattleState, self: effects.StackEffect<object, Knight>) {
        const count = effects.stacks(self);

        return update(
            battle,
            self.ref.host,
            compose(
                offense.setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: attackBonus * count })],
                }),
                actions.setSpeedContribution({
                    id,
                    group: null,
                    value: [modifier({ addition: speedBonus * count })],
                }),
            ),
        );
    }

    const boost: effects.StackDefinition<object, Knight> = {
        id,
        group: {
            id,
            type: "STACK",
            maxCount: 10,
            maxEffectiveCount: null,
            expirationPolicy: "END",
            refreshAtMax: false,
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(offense.removeAttackContribution(id), actions.removeSpeedContribution(id)),
            ),
    };
    const mark: effects.Definition<object, Unit> = {
        id: "boilblood-knight/mark",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(removing, {
                    id: `@effect/${self.id}/death`,
                    priority: 0,
                    invoke(battle, departure) {
                        const source = self.source?.get(battle);
                        if (
                            departure.reason === "DEATH" &&
                            source?.lifecycle === "ACTIVE" &&
                            actions.hasAction(source) &&
                            offense.hasOffense(source)
                        ) {
                            const host = ref(source);
                            battle = effects.install(battle, host, boost, {
                                source: host,
                                scopes: [],
                                expiration: { type: "INFINITE" },
                                enabled: true,
                                durable: false,
                                resistable: false,
                            }).state;
                        }

                        return { state: battle, value: undefined };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/death`)),
    };
    const aura = entryAura(
        "boilblood-knight/aura",
        mark,
        (_battle, source, target): target is Unit =>
            ref(source) !== ref(target) &&
            hasSide(source) &&
            side(source.side.value)(target) &&
            living(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );
    const mode: effects.Definition<object, Unit> = {
        id: "boilblood-knight/rage",
        group: null,
        initialize: () => ({}),
    };
    const hooks = Hooks.empty()
        .set(entered, {
            id: aura.id,
            priority: 0,
            invoke(battle, owner) {
                const host = ref(owner);

                return {
                    state: effects.install(battle, host, aura, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        durable: true,
                        resistable: false,
                    }).state,
                    value: undefined,
                };
            },
        })
        .set(actions.beforeRelease, {
            id: mode.id,
            priority: 0,
            invoke(battle, { source }) {
                const full = effects
                    .forHost(battle, source)
                    .some(
                        (e) =>
                            e.definition === boost &&
                            e.lifecycle === "ACTIVE" &&
                            effects.hasStack(e) &&
                            effects.stacks(e) === threshold,
                    );
                if (full) {
                    // Rage 与 Default 的 Combat 同时序同伤害，切换模式沿用同一攻击时钟。
                    battle = update(battle, source, removeHook(actions.beforeRelease, mode.id));
                    battle = effects.install(battle, source, mode, {
                        source,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        durable: true,
                        resistable: false,
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        });

    function isRaging(battle: BattleState, self: Unit) {
        return effects
            .forHost(battle, ref(self))
            .some((effect) => effect.definition === mode && effect.lifecycle === "ACTIVE");
    }

    return { attack, hooks, isRaging };
}

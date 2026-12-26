import { supply, type Card } from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../core/battle/deployment/deck/index.js";
import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    removed,
    removing,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { forceRetreat } from "../../../common/forced-retreat.js";
import type { Parameters } from "./parameters.js";
import { hasCombo } from "./pulse.js";
import type { Nearl } from "./unit.js";

function shields(
    count: number,
): effects.Definition<{ readonly remaining: number }, Unit & Vitality> {
    return {
        id: "nearl-the-radiant-knight/shields",
        group: null,
        initialize: () => ({ remaining: count }),
        onEnable(battle, self) {
            const shield = effects.ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/shield`,
                    priority: 0,
                    invoke(battle, context, pending) {
                        const current = shield.get(battle);
                        if (
                            current?.lifecycle !== "ACTIVE" ||
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            pending.type === "CANCELLED" ||
                            pending.amount <= 0
                        ) {
                            return { state: battle, value: pending };
                        }

                        const blocked = decrease.cancel(pending, "BLOCKED", context.forbidden);
                        if (blocked.type === "CANCELLED") {
                            const remaining = current.state.remaining - 1;
                            battle =
                                remaining === 0
                                    ? effects.remove(battle, shield, "DEPLETED")
                                    : effects.setState(battle, shield, { remaining });
                        }

                        return { state: battle, value: blocked };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/shield`),
            ),
    };
}

function withdraw(card: Ref<Card>, scale: number) {
    const id = "nearl-the-radiant-knight/withdraw";
    const cooldown = { id, group: null, value: [modifier({ finalScaler: scale })] };

    return compose(
        setHook(removing, {
            id,
            priority: 0,
            invoke: (battle) => ({
                state: replace(
                    battle,
                    supply.setRedeployTimeContribution(card.get(battle)!, cooldown),
                ),
                value: undefined,
            }),
        }),
        // Card recycling samples the multiplier at priority zero.
        setHook(removed, {
            id,
            priority: -1,
            invoke: (battle) => ({
                state: replace(
                    battle,
                    supply.removeRedeployTimeContribution(card.get(battle)!, id),
                ),
                value: undefined,
            }),
        }),
    );
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): skills.Definition<object, object, Nearl> {
    const { id, cost, sp, durationTicks } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const shield = shields(skill.shields);

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter(battle, host) {
            const owner = host.get(battle)!;
            const card = owner.deployable.card;
            if (card === null) {
                return battle;
            }

            const scale = hasCombo(battle, owner, "ENTRY") ? skill.comboScale : skill.redeployScale;

            return update(battle, host, withdraw(card, scale));
        },
        activation: {
            trigger: "PASSIVE",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                return effects.install(update(battle, host, bonus), host, shield, {
                    source: host,
                    scopes: [skills.ref(self)],
                    resistable: false,
                    durable: false,
                    enabled: true,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd: (battle, host) =>
                forceRetreat(update(battle, host, offense.removeAttackContribution(id)), host),
        },
    };
}

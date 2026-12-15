import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { receivingEffect } from "../../../../../core/effects/damage-receiving.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { initial, recipient, type Bard, type Song } from "../trait.js";
import type { Parameters } from "./parameters.js";
import { resonant } from "./summons/card.js";
import { end, resonate } from "./talent.js";

function protect(host: Ref<Bard>, share: number) {
    const id = "skadi-the-corrupting-heart/protect";

    return receivingEffect(
        id,
        { id, type: "DEFAULT", priority: Math.trunc(share * 1000) },
        () => ({}),
        -2000,
        (battle, _self, _context, pending) => {
            if (
                pending.type !== "NORMAL" ||
                pending.amount <= 0 ||
                !vitality.canReceiveHp(battle, host)
            ) {
                return { state: battle, value: pending };
            }

            const amount = pending.amount * share;
            const request = damage.createRequest({
                source: null,
                target: host,
                nature: "LOSS",
                hitRecovery: false,
                attackHit: null,
                applyWay: "NONE",
                parameters: { type: "TRUE", attack: { power: amount } },
            });
            const result = damage.apply({
                state: battle,
                request,
                value: {
                    basis: { type: "TRUE", power: amount },
                    initial: { type: "NORMAL", amount },
                },
            });

            return { state: result.state, value: { ...pending, amount: pending.amount - amount } };
        },
    );
}

export function createS1(
    { cost, durationTicks, share, maxHp, recovery }: Extract<Parameters["skill"], { type: "S1" }>,
    reduction: number | null,
): Song {
    const capacity: effects.Definition<object, Unit & vitality.Vitality> = {
        id: "skadi-the-corrupting-heart/capacity",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setMaxHpContribution({
                    id: `@effect/${self.id}/capacity`,
                    group: null,
                    value: [modifier({ multiplier: maxHp })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeMaxHpContribution(`@effect/${self.id}/capacity`),
            ),
    };

    return {
        trigger: "MANUAL",
        startup: null,
        ignoreRestrictions: [],
        cost,
        requirement: cost,
        initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
        onStart(battle, host, self) {
            const source = host.get(battle)!;
            const power = vitality.resolveMaxHp(source.definition.vitality, source.vitality);
            battle = heal(battle, {
                source: host,
                target: host,
                parameters: { power, multiplier: 1 },
            }).state;

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const applied = initial(host, [ref(self)]);
            battle = effects.install(battle, host, capacity, applied).state;
            battle = resonate(battle, host, ref(self), recovery, reduction);
            const aura = contactAura(
                "skadi-the-corrupting-heart/s1",
                protect(host, share),
                resonant,
                (state, source, target): target is Unit & vitality.Vitality =>
                    ref(target) !== host && recipient(state, source, target),
            );

            return effects.install(battle, host, aura, applied).state;
        },
        onEnd: end,
    };
}

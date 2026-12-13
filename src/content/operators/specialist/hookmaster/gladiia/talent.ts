import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { receivingEffect } from "../../../../../core/effects/damage-receiving.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    filterTag,
    groupTag,
    side,
} from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & vitality.Vitality;

function waves(talent: NonNullable<Parameters["waves"]>) {
    const protectsAgainst = talent.allEnemies ? side("ENEMY") : filterTag("seamonster");
    const protection = receivingEffect(
        "gladiia/protection",
        null,
        () => ({}),
        0,
        (battle, _self, context, pending) => {
            const source = context.request.source?.get(battle);
            const type = context.basis.type;
            if (
                pending.type !== "NORMAL" ||
                (type !== "PHYSICAL" && type !== "ARTS") ||
                !source ||
                !protectsAgainst(source)
            ) {
                return { state: battle, value: pending };
            }

            return {
                state: battle,
                value: { ...pending, amount: pending.amount * (1 - talent.reduction) },
            };
        },
    );
    const recovery: effects.Definition<object, Recipient> = {
        id: "gladiia/recovery",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoveryRatio", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: talent.recovery })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoveryRatio", `@effect/${self.id}/recovery`),
            ),
    };

    return entryAura(
        "gladiia/waves",
        { ...effects.composeEffect(recovery, [protection]), group: null },
        (_battle, _source, target): target is Recipient =>
            vitality.living(target) &&
            isPresent(target) &&
            side("ALLY")(target) &&
            groupTag("abyssal")(target),
    );
}

export function hooks({ waves: wave, prey }: Parameters) {
    let result = Hooks.empty();
    if (wave) {
        const aura = waves(wave);
        result = result.set(entered, {
            id: aura.id,
            priority: 0,
            invoke: (battle, self) => ({
                state: effects.install(battle, ref(self), aura, {
                    source: ref(self),
                    scopes: [],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            }),
        });
    }
    if (prey) {
        result = result.set(damage.sourceFormula, {
            id: "gladiia/prey",
            priority: 0,
            accepts(battle, { request }) {
                const target = request.target.get(battle);

                return (
                    request.nature !== "LOSS" &&
                    !!target &&
                    shiftable.hasShiftable(target) &&
                    shiftable.resolveMassLevel(battle, target) <= prey.weight
                );
            },
            invoke: (battle, _context, value) => ({
                state: battle,
                value: {
                    ...value,
                    attack: { ...value.attack, multiplier: value.attack.multiplier * prey.scale },
                },
            }),
        });
    }

    return result;
}

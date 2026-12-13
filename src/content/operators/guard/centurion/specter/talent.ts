import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import { entryAura } from "../../../../common/aura.js";
import { groupTag, side } from "../../../../../core/unit/capability/classification/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    optional,
    ref,
    update,
    setHook,
    removeHook,
    type Unit,
} from "../../../../../core/unit/index.js";
import { initialChange } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

const allySide = side("ALLY");
const abyssalGroup = groupTag("abyssal");

const id = "specter/abyssal-experience";

function abyssalAura(scale: number) {
    const child = {
        id: `${id}/recipient`,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(damage.sourceOutput, {
                    id: `@effect/${self.id}/damage`,
                    priority: 0,
                    accepts(state, { request }) {
                        const source = self.source?.get(state);

                        return (
                            request.nature !== "LOSS" &&
                            source?.lifecycle === "ACTIVE" &&
                            isPresent(source)
                        );
                    },
                    invoke: (state, _context, amount) => ({ state, value: amount * scale }),
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.sourceOutput, `@effect/${self.id}/damage`),
            ),
    } satisfies Definition<object, Unit>;

    return entryAura(
        id,
        child,
        (_battle, _source, target): target is Unit => allySide(target) && abyssalGroup(target),
    );
}

export function regeneration({ maxHpBonus, recoveryRatio }: Parameters) {
    if (maxHpBonus === 0 && recoveryRatio === 0) {
        return null;
    }

    const regenerationId = "specter/regeneration";
    const bonus = compose(
        vitality.setMaxHpContribution({
            id: regenerationId,
            group: null,
            value: [modifier({ multiplier: maxHpBonus })],
        }),
        vitality.setContribution("recoveryRatio", {
            id: regenerationId,
            group: null,
            value: [modifier({ addition: recoveryRatio })],
        }),
    );

    return initialChange(regenerationId, optional(vitality.hasVitality, bonus));
}

export function createHooks(abyssalDamageScale: number): Hooks {
    if (abyssalDamageScale === 1) {
        return Hooks.empty();
    }

    const aura = abyssalAura(abyssalDamageScale);

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);

            return {
                state: install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}

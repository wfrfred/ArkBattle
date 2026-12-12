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
    ref,
    update,
    setHook,
    removeHook,
    type Unit,
} from "../../../../../core/unit/index.js";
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

export function createHooks({ maxHpBonus, recoveryRatio, abyssalDamageScale }: Parameters) {
    let hooks = Hooks.empty();
    if (maxHpBonus !== 0 || recoveryRatio !== 0) {
        const bonus = compose(
            vitality.setMaxHpContribution({
                id: "specter/regeneration",
                group: null,
                value: [modifier({ multiplier: maxHpBonus })],
            }),
            vitality.setContribution("recoveryRatio", {
                id: "specter/regeneration",
                group: null,
                value: [modifier({ addition: recoveryRatio })],
            }),
        );
        hooks = hooks.set(entered, {
            id: "specter/regeneration",
            priority: 0,
            invoke: (battle, self) => ({
                state: vitality.hasVitality(self) ? update(battle, ref(self), bonus) : battle,
                value: undefined,
            }),
        });
    }
    if (abyssalDamageScale !== 1) {
        const aura = abyssalAura(abyssalDamageScale);
        hooks = hooks.set(entered, {
            id: "specter/abyssal-experience",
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

    return hooks;
}

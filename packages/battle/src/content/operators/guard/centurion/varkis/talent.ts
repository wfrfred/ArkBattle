import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import {
    hasVitality,
    hpRatio,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { entryAura } from "../../../../common/aura.js";
import { groupTag, side } from "../../../../../core/unit/capability/classification/index.js";
import { physicalResistance } from "../module.js";

const allySide = side("ALLY");
const minosGroup = groupTag("minos");

const id = "varkis/minos-talent";

function aura(scale: number) {
    const child = {
        id,
        group: { id, type: "DEFAULT", priority: scale },
        initialize: () => ({}),
        onEnable(battle, self) {
            return units.update(
                battle,
                self.ref.host,
                units.setHook(damage.sourceFormula, {
                    id: `@effect/${self.id}/damage`,
                    priority: 0,
                    invoke(state, { request }, parameters) {
                        const owner = self.ref.host.get(state);
                        const target = request.target.get(state);
                        if (
                            owner === undefined ||
                            target === undefined ||
                            hpRatio(target) > hpRatio(owner)
                        ) {
                            return { state, value: parameters };
                        }

                        return {
                            state,
                            value: {
                                ...parameters,
                                attack: {
                                    ...parameters.attack,
                                    multiplier: parameters.attack.multiplier * scale,
                                },
                            },
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.removeHook(damage.sourceFormula, `@effect/${self.id}/damage`),
            ),
    } satisfies Definition<object, units.Unit & Vitality>;

    return entryAura(
        `${id}/aura`,
        child,
        (_battle, _source, target): target is units.Unit & Vitality =>
            hasVitality(target) && isPresent(target) && allySide(target) && minosGroup(target),
    );
}

export function createHooks(parameters: Parameters) {
    const talent = parameters.talentScale === 1 ? null : aura(parameters.talentScale);
    let hooks = Hooks.empty();
    if (talent !== null) {
        hooks = hooks.set(units.entered, {
            id: "varkis/talent",
            priority: 0,
            invoke(battle, unit) {
                const host = ref(unit);

                return {
                    state: install(battle, host, talent, {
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

    return physicalResistance(hooks, "varkis/physical-resistance", parameters.protection);
}

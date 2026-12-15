import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { fromDamage } from "../../../../common/effects/injury.js";
import { eliteHitSp } from "../module.js";
import type { Parameters } from "./parameters.js";

function mark({
    resistance,
    addition,
}: NonNullable<Parameters["incision"]>): effects.Definition<object, Unit & vitality.Vitality> {
    const id = "logos/incision";

    return {
        id,
        group: { type: "EXTEND", id },
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = `@effect/${self.id}/incision`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("resistance", {
                        id: key,
                        group: null,
                        value: [modifier({ addition: resistance })],
                    }),
                    setHook(damage.targetFormula, {
                        id: key,
                        priority: 0,
                        accepts: (_battle, _context, parameters) => parameters.type === "ARTS",
                        invoke: (state, _context, parameters) => ({
                            state,
                            value: {
                                ...parameters,
                                attack: {
                                    ...parameters.attack,
                                    addition: parameters.attack.addition + addition,
                                },
                            },
                        }),
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/incision`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("resistance", key),
                    removeHook(damage.targetFormula, key),
                ),
            );
        },
    };
}

export function talentHooks({ incision, necrosisRatio, eliteHitSp: sp }: Parameters): Hooks {
    let hooks = eliteHitSp(sp);
    if (incision !== null) {
        const definition = mark(incision);
        hooks = hooks.set(damage.sourceFormula, {
            id: "logos/incision",
            priority: 0,
            invoke(battle, { source, request }, parameters) {
                const installed = effects.install(battle, request.target, definition, {
                    source,
                    scopes: [],
                    expiration: effects.duration(incision.durationTicks),
                    resistable: false,
                    durable: false,
                    enabled: true,
                });

                return { state: installed.state, value: parameters };
            },
        });
    }
    if (necrosisRatio > 0) {
        hooks = hooks.set(damage.sourceApplied, {
            ...fromDamage("logos/necrosis", "NECROSIS", necrosisRatio, "NONE"),
            accepts: (_battle, { basis }) => basis.type === "ARTS",
        });
    }

    return hooks;
}

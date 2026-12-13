import { sourceOutput } from "../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../core/battle/resource/hp/healing/index.js";
import { composeEffect, type Definition } from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import type { Hooks } from "../../../../core/hook.js";
import { removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { vitalityPassive } from "./effect.js";

export function attackHealing(
    amount: number,
    acceptsTarget: ((target: Unit) => boolean) | null,
): Hooks {
    const recovery: Definition<object, Unit & Vitality> = {
        id: "soloblade/attack-healing",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(sourceOutput, {
                    id: `@effect/${self.id}/trait-heal`,
                    priority: 0,
                    accepts: (battle, { request }) =>
                        request.nature !== "LOSS" &&
                        (acceptsTarget === null || acceptsTarget(request.target.get(battle)!)),
                    invoke: (battle, _context, value) => ({
                        state: heal(battle, {
                            source: host,
                            target: host,
                            parameters: { power: amount, multiplier: 1 },
                        }).state,
                        value,
                    }),
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(sourceOutput, `@effect/${self.id}/trait-heal`),
            ),
    };

    return vitalityPassive(recovery.id, composeEffect(recovery, [healFree]));
}

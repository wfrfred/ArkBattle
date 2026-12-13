import { sourceFormula } from "../../../../../../core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import * as effects from "../../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../../core/hook.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../../core/unit/index.js";
import { activeOwner, type Owner } from "../../../../common/summon-owner.js";
import type { Parameters } from "../parameters.js";

function reduction(
    id: string,
    defense: number,
): effects.Definition<object, Unit & vitality.Vitality> {
    return {
        id,
        group: { id, type: "DEFAULT", priority: -defense },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ finalScaler: 1 + defense })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };
}

export function weakness(owner: Owner, talent: Parameters["typewriter"]["weakness"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const resolve = activeOwner(owner);
    const area = fromTiles(talent.range, "RIGHT");
    const near = reduction("typewriter/weakness-near", talent.near);
    const far = reduction("typewriter/weakness-far", talent.far);

    return Hooks.empty().set(sourceFormula, {
        id: "typewriter/weakness",
        priority: 0,
        invoke(battle, { source, request }, parameters) {
            const host = resolve(battle)?.get(battle);
            const token = source?.get(battle);
            const close =
                host !== undefined && token !== undefined && inRange(host.position, area)(token);

            return {
                state: effects.install(battle, request.target, close ? near : far, {
                    source,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: effects.duration(talent.durationTicks),
                }).state,
                value: parameters,
            };
        },
    });
}

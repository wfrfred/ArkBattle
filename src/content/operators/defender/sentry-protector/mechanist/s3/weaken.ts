import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { weaken } from "../../../../../../core/effects/attribute.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import { hasOffense, type Offense } from "../../../../../../core/unit/capability/offense/index.js";
import { all, type Unit } from "../../../../../../core/unit/index.js";
import { contactAura } from "../../../../../common/aura.js";
import type { Parameters } from "../parameters.js";

type Weaken = Extract<Parameters["skill"], { type: "S3" }>["weaken"];

export function createWeaken({ radius, ratio, step, intervalTicks }: Weaken) {
    function apply(battle: BattleState, host: Ref<Unit & Sided>, elapsed: number): BattleState {
        const strength = ratio - step * elapsed;
        if (strength <= 0) {
            return battle;
        }

        const aura = contactAura(
            "mechanist/weaken",
            weaken(strength),
            (current, source: Unit & Sided) =>
                all(current)
                    .filter(targeting.damage(source)(current))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .filter(
                        targeting.inRange(source.position, [
                            { type: "CIRCLE", offset: [0, 0], radius },
                        ]),
                    ),
            (_current, _source, target): target is Unit & Offense => hasOffense(target),
        );

        return effects.install(
            battle,
            host,
            {
                ...aura,
                onEnd: (current, _self, reason) =>
                    reason === "EXPIRED" ? apply(current, host, elapsed + 1) : current,
            },
            {
                source: host,
                scopes: [],
                expiration: effects.duration(intervalTicks),
                durable: true,
                enabled: true,
                resistable: false,
            },
        ).state;
    }

    return (battle: BattleState, host: Ref<Unit & Sided>) => apply(battle, host, 0);
}

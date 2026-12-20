import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { install, setState, type Definition } from "../../../../core/effect/index.js";
import { sluggishImmunity } from "../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import { deal } from "../../common/elemental-damage.js";
import type { Parameters } from "./parameters.js";

export function boiling({ rangeRadius, attackScale, elementRatio }: Parameters) {
    const heat: Definition<PeriodicTimer, Unit & Vitality> = {
        id: "boiling-point/heat",
        group: null,
        initialize: () => periodic(secondsToTicks(1)),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = setState(battle, ref(self), timer);
            const source = self.source?.get(battle);
            if (!triggered || source === undefined || !hasOffense(source)) {
                return battle;
            }

            const target = self.ref.host;
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: self.source,
                    target,
                    attackHit: null,
                    attackType: "BUFF",
                    applyWay: "NONE",
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, source), multiplier: attackScale },
                    },
                }),
            ).state;
            const current = ref(source).get(battle);

            return current === undefined
                ? battle
                : deal(
                      battle,
                      self.source,
                      target,
                      "BURN",
                      resolveAttack(battle, current) * elementRatio,
                  );
        },
    };
    const aura = contactAura(
        "boiling-point/aura",
        heat,
        circle(rangeRadius),
        (battle, source, target): target is Unit & Vitality =>
            targeting.damage(source)(battle)(target) &&
            targeting.inLayers(["GROUND"])(target) &&
            targeting.inCategories(["DEFAULT"])(target),
    );

    return auraOnEntry(aura).set(entered, {
        id: sluggishImmunity.id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);

            return {
                state: install(battle, host, sluggishImmunity, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state,
                value: undefined,
            };
        },
    });
}

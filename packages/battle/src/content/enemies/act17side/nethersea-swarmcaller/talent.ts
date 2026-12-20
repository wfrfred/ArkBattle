import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { install, setState, type Definition } from "../../../../core/effect/index.js";
import { resistance, sluggishImmunity } from "../../../../core/effects/abnormal/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import * as elemental from "../../common/elemental-damage.js";
import type { Parameters } from "./parameters.js";

const pulse: Definition<PeriodicTimer, Unit & Vitality> = {
    id: "nethersea-swarmcaller/pulse",
    group: null,
    initialize: () => periodic(TICKS_PER_SECOND),
    onTick(battle, self) {
        const { timer, triggered } = advance(self.state, 1);
        battle = setState(battle, ref(self), timer);
        const source = self.source?.get(battle);
        if (!triggered || source?.lifecycle !== "ACTIVE" || !hasOffense(source)) {
            return battle;
        }

        return damage.deal(
            battle,
            damage.createRequest({
                source: ref(source),
                target: self.ref.host,
                attackHit: null,
                applyWay: "NONE",
                hitRecovery: false,
                parameters: { type: "ARTS", attack: { power: resolveAttack(battle, source) } },
            }),
        ).state;
    },
};

export function swarm({ rangeRadius, neuralRatio, resistanceRatio }: Parameters) {
    const aura = contactAura(
        "nethersea-swarmcaller/aura",
        pulse,
        circle(rangeRadius),
        (battle, source, target): target is Unit & Vitality =>
            targeting.damage(source)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );
    const status = resistance(resistanceRatio);

    return auraOnEntry(aura)
        .set(entered, {
            id: "nethersea-swarmcaller/resistance",
            priority: 0,
            invoke(battle, unit) {
                const host = ref(unit);
                const initial = {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                } as const;
                battle = install(battle, host, sluggishImmunity, initial).state;

                return { state: install(battle, host, status, initial).state, value: undefined };
            },
        })
        .set(damage.sourceOutput, {
            id: "nethersea-swarmcaller/neural",
            priority: 0,
            invoke(battle, { request }, amount) {
                const source = request.source?.get(battle);
                if (source !== undefined && hasOffense(source)) {
                    battle = elemental.deal(
                        battle,
                        request.source,
                        request.target,
                        "NEURAL",
                        resolveAttack(battle, source) * neuralRatio,
                    );
                }

                return { state: battle, value: amount };
            },
        });
}

import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { weaken } from "../../../../../core/effects/attribute.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { strike, type Shot } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Toska } from "./unit.js";

type Target = Unit & Vitality;

type Talent = NonNullable<Parameters["imprint"]>;

interface Pulse {
    readonly power: number;
    readonly next: number;
}

const dotId = "toska/imprint-damage";

function dot(power: number): effects.Definition<Pulse, Target> {
    return {
        id: dotId,
        group: { id: dotId, type: "EXTEND", partition: (_battle, source) => source },
        initialize: (battle) => ({ power, next: battle.tick + TICKS_PER_SECOND }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                ...self.state,
                next: battle.tick + TICKS_PER_SECOND,
            });
            const request = damage.createRequest({
                source: self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null,
                killer: self.source,
                target: self.ref.host,
                attackType: "BUFF",
                applyWay: "NONE",
                attackHit: null,
                parameters: { type: "ARTS", attack: { power: self.state.power } },
            });

            return damage.apply(damage.output(damage.formula(battle, request, null))).state;
        },
    };
}

function isDot(effect: effects.Effect): effect is effects.Effect<Pulse, Target> {
    return effect.definition.id === dotId;
}

function applyDot(
    battle: BattleState,
    target: Ref<Target>,
    initial: effects.Initial,
    power: number,
) {
    const installed = effects.install(battle, target, dot(power), initial);
    const retained = installed.value?.get(installed.state);

    return retained &&
        isDot(retained) &&
        retained.lifecycle !== "ENDING" &&
        retained.state.power < power
        ? effects.setState(installed.state, ref(retained), { ...retained.state, power })
        : installed.state;
}

export function enhanced(talent: Talent) {
    const weakness = weaken(talent.weaken);

    return tracking.standard<Toska, Target, Shot & { readonly selector: Toska }>(
        { id: "projectile_chr_tocka_t2", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason !== "ARRIVED" && reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvents.impact(battle, self, null);
            const { source, snapshot } = self.state;
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        source.get(battle) ?? snapshot.selector,
                        (r) => r === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: talent.radius },
                    ]),
                )
                .map(ref)
                .toArray();
            const initial: effects.Initial = {
                source,
                scopes: [],
                expiration: { type: "DEADLINE", tick: battle.tick + talent.durationTicks },
                enabled: true,
                resistable: false,
                durable: false,
            };

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = strike(battle, source, target, snapshot, 1);
                const unit = target.get(battle);
                if (!unit || !canReceiveHp(battle, target)) {
                    continue;
                }
                if (hasOffense(unit)) {
                    battle = effects.install(battle, ref(unit), weakness, initial).state;
                }

                battle = applyDot(battle, target, initial, snapshot.power * talent.scale);
            }

            return battle;
        },
    );
}

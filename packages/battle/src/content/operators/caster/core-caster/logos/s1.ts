import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { contactAura } from "../../../../common/aura.js";
import { expand, ranged, restore } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { transfer, trigger } from "./projectile.js";
import type { Logos } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

function aura(source: Ref<Logos>, skill: Skill, evolution: Parameters["evolution"]) {
    const interval = secondsToTicks(0.1);
    const attempt: effects.Definition<PeriodicTimer, Unit & Vitality> = {
        id: "logos/execution",
        group: null,
        initialize: () => periodic(interval, 0),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, effects.resolveRate(battle, self));
            battle = effects.setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            const target = self.ref.host;
            const unit = source.get(battle);
            const victim = target.get(battle);
            if (
                unit?.lifecycle !== "ACTIVE" ||
                victim === undefined ||
                !targeting.damage(unit)(battle)(victim)
            ) {
                return battle;
            }

            const hp = victim.vitality.health.hp;
            if (hp >= resolveAttack(battle, unit) * skill.threshold) {
                return battle;
            }

            const request = damage.createRequest({
                source: null,
                killer: source,
                target,
                attackHit: null,
                applyWay: "NONE",
                parameters: { type: "TRUE", attack: { power: skill.killDamage } },
            });
            const result = damage.apply(damage.output(damage.formula(battle, request, null)), {
                exclude: [],
                forbidden: new Set(["MISS", "BLOCKED", "HIT_FAILED"]),
            });
            battle = result.state;

            if (ref(self).get(battle)?.lifecycle === "ACTIVE") {
                battle = effects.remove(battle, ref(self));
            }
            if (
                result.value.type !== "APPLIED" ||
                !result.value.killed ||
                source.get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            battle = trigger(battle, source, evolution);

            return transfer(battle, source, victim.position, hp);
        },
    };

    return contactAura(
        "logos/s1-aura",
        attempt,
        (battle, unit: Logos) =>
            all(battle)
                .filter(side("ENEMY"))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(unit.position, resolveRange(unit))),
        (battle, unit, target): target is Unit & Vitality => targeting.damage(unit)(battle)(target),
    );
}

export function createS1(skill: Skill, evolution: Parameters["evolution"]) {
    const action = ranged(evolution, skill);
    const definition: Definition<object, object, Logos> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: "logos/startup",
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, expand(skill)), host, action);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return effects.install(battle, host, aura(host, skill, evolution), {
                    source: host,
                    scopes: [ref(active)],
                    enabled: true,
                    durable: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd(battle, host) {
                const unit = host.get(battle);

                return unit === undefined
                    ? battle
                    : resetAttack(
                          update(battle, host, restore(skill, unit)),
                          host,
                          "normal-attack",
                      );
            },
        },
    };

    return { action, skill: definition };
}

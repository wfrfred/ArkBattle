import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    hasEffectiveLevitate,
    hasImmunity,
    installLevitate,
    levitateImmunity,
} from "../../../../../core/effects/abnormal/index.js";
import { isInvincible } from "../../../../../core/effects/protection/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { hasProfession } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Target } from "../action.js";
import type { Parameters } from "./parameters.js";
import type { Haruka } from "./unit.js";

type Summer = Extract<Parameters["skill"], { type: "S3" }>;

function pulses(
    source: Ref<Haruka>,
    s: Summer,
    power: number,
): effects.Definition<{ next: number }, Target> {
    return {
        id: "haruka/summer-pulses",
        group: null,
        initialize: (battle) => ({ next: battle.tick + secondsToTicks(0.5) }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                next: self.state.next + s.intervalTicks,
            });
            const target = self.ref.host;
            if (!hasEffectiveLevitate(battle, target)) {
                return battle;
            }

            const owner = source.get(battle);
            const live = owner?.lifecycle === "ACTIVE";

            return damage.deal(
                battle,
                damage.createRequest({
                    source: live ? source : null,
                    target,
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: live ? resolveAttack(battle, owner) : power,
                            multiplier: s.scale,
                        },
                    },
                }),
            ).state;
        },
    };
}

export function counter(battle: State, source: Ref<Haruka>, enemy: Ref<Unit>, s: Summer) {
    const target = enemy.get(battle),
        owner = source.get(battle);
    if (
        !target ||
        !owner ||
        hasProfession(target) ||
        !targeting.damage(owner)(battle)(target) ||
        isInvincible(battle, enemy) ||
        hasImmunity(battle, enemy, levitateImmunity)
    ) {
        return battle;
    }

    const power = resolveAttack(battle, owner);
    const control = installLevitate(battle, enemy, source, s.levitateTicks);
    if (control.value === null) {
        return control.state;
    }

    return effects.install(control.state, ref(target), pulses(source, s, power), {
        source,
        scopes: [control.value],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

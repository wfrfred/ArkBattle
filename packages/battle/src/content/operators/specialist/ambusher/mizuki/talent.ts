import type { State } from "../../../../../core/battle/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import {
    hpRatio,
    living,
    resolveMaxHp,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { auraHooks } from "../trait.js";
import { enemiesInRange } from "../targeting.js";
import type { Parameters } from "./parameters.js";

type Contact = effects.Effect<{ readonly boosted: boolean }, Unit & Vitality>;

export function countertransference(talent: Parameters["countertransference"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const { attack, threshold } = talent;
    const id = "mizuki/countertransference";

    function setBonus(battle: State, self: Contact, boosted: boolean) {
        if (self.state.boosted === boosted) {
            return battle;
        }

        const source = self.source?.get(battle);
        if (source === undefined || !offense.hasOffense(source)) {
            return battle;
        }

        const key = `@effect/${self.id}/attack`;
        battle = effects.setState(battle, ref(self), { boosted });

        return update(
            battle,
            ref(source),
            boosted
                ? offense.setAttackContribution({
                      id: key,
                      group: { id, priority: attack },
                      value: [modifier({ multiplier: attack })],
                  })
                : offense.removeAttackContribution(key),
        );
    }

    function refresh(battle: State, self: Contact) {
        const target = self.ref.host.get(battle)!;

        return setBonus(battle, self, hpRatio(target) <= threshold);
    }

    const contact: effects.Definition<Contact["state"], Unit & Vitality> = {
        id,
        group: null,
        initialize: () => ({ boosted: false }),
        onEnable: refresh,
        onTick: refresh,
        onDisable: (battle, self) => setBonus(battle, self, false),
    };

    return auraHooks(
        contactAura(
            "mizuki/countertransference-aura",
            contact,
            enemiesInRange,
            (_battle, _source, target): target is Unit & Vitality =>
                living(target) &&
                targeting.inCategories(["DEFAULT"])(target) &&
                targeting.inLayers(["GROUND", "AIR"])(target),
        ),
    );
}

export function killRecovery(ratio: number | null): Hooks {
    if (ratio === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(targetKilled, {
        id: "mizuki/kill-recovery",
        priority: 0,
        invoke(battle, { killer }) {
            const source = killer?.get(battle);
            if (source !== undefined && living(source)) {
                const host = ref(source);
                battle = heal(battle, {
                    source: host,
                    target: host,
                    parameters: {
                        power: resolveMaxHp(source.definition.vitality, source.vitality),
                        multiplier: ratio,
                    },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

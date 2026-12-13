import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Definition } from "../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { Hooks } from "../../../../core/hook.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { update, type Unit } from "../../../../core/unit/index.js";
import { value } from "../../../../data/blackboard.js";
import type { Talent } from "../../common/parameters/talent.js";
import { contactAura } from "../../../common/aura.js";
import { enemiesInRange, type Host } from "./targeting.js";
import { auraHooks } from "./trait.js";

type Target = Unit & locomotion.Locomotion;

export function resolveSlowScale(talents: readonly Talent[]) {
    const aura = talents.find((entry) => entry.key === "10");
    if (aura === undefined) {
        throw new TypeError("missing AMB-X slowdown talent");
    }

    return 1 + value(aura.blackboard, "move_speed");
}

function createAura(id: string, scale: number) {
    const slow: Definition<object, Target> = {
        id,
        group: { id, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/ambusher-slow`,
                    group: null,
                    value: [modifier({ finalScaler: scale })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.removeSpeedContribution(`@effect/${self.id}/ambusher-slow`),
            ),
    };

    return contactAura<object, Host, Target>(
        "ambusher/module-aura",
        slow,
        enemiesInRange,
        (battle, source, target): target is Target =>
            targeting.damage(
                source,
                (restriction) => restriction === camouflageRestriction,
            )(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND"])(target) &&
            locomotion.hasLocomotion(target),
    );
}

export function moduleHooks(id: string, scale: number | null): Hooks {
    if (scale === null) {
        return Hooks.empty();
    }

    return auraHooks(createAura(id, scale));
}

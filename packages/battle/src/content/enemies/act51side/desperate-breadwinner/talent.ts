import { beforeReceive } from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Definition } from "../../../../core/effect/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";

export function protectionAura(ratio: number) {
    const id = "desperate-breadwinner/protection";
    const child: Definition<object, Unit & Vitality> = {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(beforeReceive, {
                    id: `@effect/${self.id}/protection`,
                    priority: 0,
                    invoke(state, { request, basis }, pending) {
                        return {
                            state,
                            value:
                                pending.type === "NORMAL" &&
                                request.nature !== "LOSS" &&
                                (basis.type === "PHYSICAL" || basis.type === "ARTS")
                                    ? { ...pending, amount: pending.amount * (1 - ratio) }
                                    : pending,
                        };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(beforeReceive, `@effect/${self.id}/protection`),
            ),
    };

    return auraOnEntry(
        contactAura(
            "desperate-breadwinner/aura",
            child,
            circle(1.7),
            (battle, source, target): target is Unit & Vitality =>
                side(source.side.value)(target) &&
                living(target) &&
                targeting.inLayers(["GROUND", "AIR"])(target) &&
                targeting.inCategories(["DEFAULT"])(target) &&
                allowsRestrictions(battle, source)(target),
        ),
    );
}

import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceable } from "../../../../core/effects/abnormal/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { hasRoute } from "../../../../core/unit/capability/route/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import {
    ref,
    removing,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import { spawn, walkableOrigin } from "../../common/summon.js";
import type { Parameters } from "./parameters.js";

export function parasitism({ child, radius }: Parameters) {
    const id = "sarkaz-bloodline-parasite/core";
    const core: effects.StackDefinition<object, Unit> = {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: null,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(removing, {
                    id: `@effect/${self.id}/summon`,
                    priority: 0,
                    invoke(state, departure) {
                        const host = departure.unit;
                        if (
                            departure.reason === "DEATH" &&
                            host.definition.id !== child.definition.id &&
                            hasRoute(host)
                        ) {
                            state = spawn(state, walkableOrigin(state, host), child, 0).state;
                        }

                        return { state, value: undefined };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/summon`)),
    };

    const contact: effects.Definition<
        { readonly stack: Ref<effects.StackEffect<object, Unit>> | null },
        Unit
    > = {
        id: "sarkaz-bloodline-parasite/contact",
        group: null,
        initialize: () => ({ stack: null }),
        onInstall(battle, self) {
            const host = self.ref.host;
            const { state, value: stack } = effects.install(battle, host, core, {
                stackCount: 1,
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            });
            if (stack === null) {
                return state;
            }

            return ref(self).get(state)?.lifecycle === "INSTALLING"
                ? effects.setState(state, ref(self), { stack })
                : effects.decreaseStack(state, stack, 1);
        },
        onEnd: (battle, self) =>
            self.state.stack === null ? battle : effects.decreaseStack(battle, self.state.stack, 1),
    };

    return auraOnEntry(
        silenceable(
            contactAura(
                "sarkaz-bloodline-parasite/aura",
                contact,
                circle(radius),
                (battle, source, target): target is Unit =>
                    ref(source) !== ref(target) &&
                    target.definition.id !== "enemy_1220_dzoms" &&
                    side(source.side.value)(target) &&
                    living(target) &&
                    targeting.inCategories(["DEFAULT"])(target) &&
                    targeting.inLayers(["GROUND", "AIR"])(target) &&
                    allowsRestrictions(battle, source)(target),
            ),
        ),
    );
}

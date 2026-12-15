import { cancel, receiving } from "../../../../../../../core/battle/resource/hp/decrease.js";
import { heal } from "../../../../../../../core/battle/resource/hp/healing/index.js";
import * as effects from "../../../../../../../core/effect/index.js";
import * as abnormal from "../../../../../../../core/effects/abnormal/index.js";
import { healFree } from "../../../../../../../core/effects/protection/index.js";
import { allyUntargetable } from "../../../../../../../core/effects/visibility.js";
import {
    profession,
    subProfession,
} from "../../../../../../../core/unit/capability/classification/index.js";
import {
    hasVitality,
    resolveMaxHp,
} from "../../../../../../../core/unit/capability/vitality/index.js";
import { removeHook, setHook, update } from "../../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../../common/capabilities.js";
import type { Owner } from "../../../../../common/summon-owner.js";
import type { Prototype } from "../../parameters.js";
import { deviceBase, permanent, supportAura, type DeviceHost } from "../support.js";
import { artillery } from "./artillery.js";

const supporter = profession(["SUPPORTER"], false);
const artificer = subProfession(["ARTIFICER"]);

function protection(device: Prototype) {
    const reduction: effects.Definition<object, DeviceHost> = {
        id: "stainless/physical-reduction",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(receiving, {
                    id: `@effect/${self.id}/physical-reduction`,
                    priority: 0,
                    invoke(state, context, pending) {
                        if (
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            context.basis.type !== "PHYSICAL" ||
                            pending.type !== "NORMAL"
                        ) {
                            return { state, value: pending };
                        }

                        return {
                            state,
                            value: { ...pending, amount: pending.amount * (1 - device.reduction) },
                        };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(receiving, `@effect/${self.id}/physical-reduction`),
            ),
    };

    return supportAura(device, reduction, hasVitality);
}

export function createPrototype(owner: Owner, device: Prototype) {
    const aura = protection(device);
    const base = deviceBase(owner, device, (battle, host, source) => {
        const initial = { ...permanent, source, scopes: [source] };

        for (const effect of [
            healFree,
            allyUntargetable,
            abnormal.blockFree,
            abnormal.stunImmunity,
            abnormal.frozenImmunity,
            abnormal.coldImmunity,
            abnormal.levitateImmunity,
            abnormal.bindImmunity,
            abnormal.silenceImmunity,
            abnormal.sleepImmunity,
        ]) {
            battle = effects.install(battle, host, effect, initial).state;
        }

        return effects.install(battle, host, aura, initial).state;
    });
    const hooks = base.hooks.set(receiving, {
        id: "stainless/repair",
        priority: 0,
        invoke(battle, context, pending) {
            if (context.type !== "DAMAGE" || context.request.nature === "LOSS") {
                return { state: battle, value: pending };
            }

            const value = cancel(pending, "UNHURTABLE", context.forbidden);
            const { target, source } = context.request;
            const attacker = source?.get(battle);
            const self = target.get(battle);
            // AlwaysNext checks the source even when an earlier step already cancelled the hit.
            if (
                self?.lifecycle === "ACTIVE" &&
                attacker !== undefined &&
                supporter(attacker) &&
                artificer(attacker)
            ) {
                const power = resolveMaxHp(self.definition.vitality, self.vitality);
                battle = heal(battle, {
                    source: target,
                    target,
                    parameters: { power, multiplier: device.repair },
                }).state;
            }

            return { state: battle, value };
        },
    });

    return {
        ...base,
        hooks,
        side: { value: "ENEMY" } as const,
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", device.attributes.taunt),
        offense: capabilities.offense(device.attributes.attack),
        range: { tiles: device.shot.range },
        facing: { restrictions: [] },
        ...artillery(owner, device),
    };
}

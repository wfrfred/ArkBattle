import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { teleportImmunity } from "../../../../core/effects/abnormal/index.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { shiftable } from "../../../../core/unit/capability/shifting/index.js";
import {
    hasTargetable,
    removeTauntContribution,
    setTauntContribution,
    type Targetable,
} from "../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, resolveMaxHp } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, remove, update, type Unit } from "../../../../core/unit/index.js";
import { periodicPassive } from "../../common/periodic.js";
import type { Parameters } from "./parameters.js";

const protection = effects.composeEffect(unbalanceImmunity, [teleportImmunity]);

export function existence({ hpRatio, durationTicks, extraTaunt }: Parameters): Hooks {
    const existing: effects.Definition<object, Unit & Targetable> = {
        id: "binding-cocoon/existing",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setTauntContribution({
                    id: `@effect/${self.id}/taunt`,
                    group: null,
                    value: [modifier({ addition: extraTaunt })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeTauntContribution(`@effect/${self.id}/taunt`)),
        onEnd: (battle, self) =>
            self.ref.host.get(battle)?.lifecycle === "ACTIVE"
                ? remove(battle, self.ref.host, { reason: "EXPIRED" })
                : battle,
    };

    const bleeding = periodicPassive(
        "binding-cocoon/bleeding",
        TICKS_PER_SECOND,
        (battle, unit) => {
            if (!hasVitality(unit)) {
                return battle;
            }

            const host = ref(unit);
            const power = resolveMaxHp(unit.definition.vitality, unit.vitality) * hpRatio;
            const request = damage.createRequest({
                source: host,
                target: host,
                attackHit: null,
                attackType: "NORMAL",
                applyWay: "NONE",
                parameters: { type: "TRUE", attack: { power } },
            });

            return damage.deal(battle, request).state;
        },
    );

    return Hooks.empty()
        .set(entered, {
            id: "binding-cocoon/existence",
            priority: 0,
            invoke(battle, self) {
                if (hasTargetable(self) && shiftable.hasShiftable(self)) {
                    const host = ref(self);
                    const initial: effects.Initial = {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    };
                    battle = effects.install(battle, host, protection, {
                        ...initial,
                        durable: true,
                    }).state;
                    battle = effects.install(battle, host, existing, {
                        ...initial,
                        expiration: effects.duration(durationTicks),
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .merge(bleeding);
}

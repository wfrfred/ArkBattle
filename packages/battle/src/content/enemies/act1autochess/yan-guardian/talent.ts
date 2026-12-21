import * as ep from "../../../../core/battle/resource/ep/damage/index.js";
import { sourceOutput } from "../../../../core/battle/resource/hp/damage/index.js";
import { install, type Definition } from "../../../../core/effect/index.js";
import { fragile } from "../../../../core/effects/damage.js";
import { allyUntargetable } from "../../../../core/effects/visibility.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasElemental, type Elemental } from "../../../../core/unit/capability/elemental/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry } from "../../common/aura.js";
import { deal } from "../../common/elemental-damage.js";
import { targets } from "./action.js";
import type { Parameters } from "./parameters.js";

export function talents({ auraRadius, fragileRatio, burnRatio }: Parameters) {
    const ignition = burn(burnRatio);
    const aura = contactAura(
        "yan-guardian/aura",
        fragile("ELEMENTAL", fragileRatio),
        (battle, source) => (hasSide(source) ? targets(battle, source, auraRadius) : []),
        (_battle, _source, target) => hasVitality(target),
    );

    return auraOnEntry(aura).set(entered, {
        id: "yan-guardian/talents",
        priority: 0,
        invoke(battle, self) {
            if (!hasTargetable(self) || !hasElemental(self) || !hasOffense(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            } as const;
            battle = install(battle, host, allyUntargetable, initial).state;
            battle = install(battle, host, epImmunity, initial).state;
            battle = install(battle, host, ignition, initial).state;

            return { state: battle, value: undefined };
        },
    });
}

const epImmunity: Definition<object, Unit & Elemental> = {
    id: "yan-guardian/ep-immunity",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            setHook(ep.beforeReceive, {
                id: `@effect/${self.id}/ep-immunity`,
                priority: 0,
                invoke: (state, { forbidden }, pending) => ({
                    state,
                    value: ep.cancel(pending, "UNSPECIFIED", forbidden),
                }),
            }),
        ),
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            removeHook(ep.beforeReceive, `@effect/${self.id}/ep-immunity`),
        ),
};

function burn(burnRatio: number): Definition<object, Unit & Offense> {
    return {
        id: "yan-guardian/burn",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(sourceOutput, {
                    id: `@effect/${self.id}/burn`,
                    priority: 0,
                    invoke(battle, { request }, value) {
                        const source = host.get(battle);
                        if (source && request.nature !== "LOSS") {
                            battle = deal(
                                battle,
                                host,
                                request.target,
                                "BURN",
                                resolveAttack(battle, source) * burnRatio,
                            );
                        }

                        return { state: battle, value };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(sourceOutput, `@effect/${self.id}/burn`)),
    };
}

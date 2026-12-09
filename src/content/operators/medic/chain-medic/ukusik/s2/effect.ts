import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import * as healing from "../../../../../../core/battle/resource/hp/healing/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { camouflage } from "../../../../../../core/effects/visibility.js";
import { nextPeriodicTick, TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../../core/unit/index.js";
import type { Attachment } from "../../projectile.js";
import { isHealFree, type Target } from "../../targeting.js";
import type { Parameters } from "../parameters.js";

interface Recovery {
    readonly nextPulse: number;
    readonly attack: number | null;
    readonly scale: number;
}

const recovery: effects.Definition<Recovery, Target> = {
    id: "ukusik/sustained-healing",
    group: {
        id: "ukusik/sustained-healing",
        type: "EXTEND",
        partition: (battle, source) =>
            source === null ? null : (cardForUnit(battle, source) ?? source),
    },
    initialize: (battle) => ({
        nextPulse: battle.tick + TICKS_PER_SECOND,
        attack: null,
        scale: 0,
    }),
    onTick(battle, self) {
        const { nextPulse, attack, scale } = self.state;
        if (battle.tick < nextPulse) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), {
            ...self.state,
            nextPulse: nextPeriodicTick(nextPulse, battle.tick, TICKS_PER_SECOND),
        });

        if (
            attack === null ||
            !canReceiveHp(battle, self.ref.host) ||
            isHealFree(battle, self.ref.host)
        ) {
            return battle;
        }

        const request = {
            source: self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null,
            target: self.ref.host,
            parameters: { power: attack, multiplier: scale },
        };

        return healing.applyHealing(request, healing.calculateHealing(battle, request, null), null)
            .state;
    },
};

interface Concealment {
    readonly nextCheck: number;
    readonly child: Ref<effects.Effect> | null;
}

const checkInterval = 3;
const concealment: effects.Definition<Concealment, Target & Targetable> = {
    id: "ukusik/conditional-camouflage",
    group: { id: "ukusik/conditional-camouflage", type: "EXTEND" },
    initialize: (battle) => ({ nextCheck: battle.tick + checkInterval, child: null }),
    onTick(battle, self) {
        if (battle.tick < self.state.nextCheck) {
            return battle;
        }

        const target = self.ref.host.get(battle)!;
        const nextCheck = nextPeriodicTick(self.state.nextCheck, battle.tick, checkInterval);
        let child = self.state.child;
        if (blocker.hasBlocker(target) && target.blocker.relations.length > 0) {
            if (child !== null) {
                battle = effects.remove(battle, child, "BLOCKING");
                child = null;
            }
        } else if (child?.get(battle) === undefined) {
            const installed = effects.install(battle, self.ref.host, camouflage, {
                source: self.source,
                resistable: false,
                durable: false,
                scopes: [ref(self)],
                enabled: true,
                expiration: { type: "INFINITE" },
            });
            battle = installed.state;
            child = installed.value;
        }

        return ref(self).get(battle)?.lifecycle === "ACTIVE"
            ? effects.setState(battle, ref(self), { nextCheck, child })
            : battle;
    },
};

export function attachment(skill: Extract<Parameters["skill"], { type: "S2" }>): Attachment {
    return (battle, _source, target, attack, selectionSource) => {
        const initial = {
            source: ref(selectionSource),
            resistable: false,
            durable: false,
            scopes: [],
            enabled: true,
            expiration: effects.duration(skill.durationTicks),
        };
        const installed = effects.install(battle, target, recovery, initial);
        battle = installed.state;

        if (installed.value !== null) {
            const current = effects.get(battle, installed.value, recovery);
            if (current?.state.attack === null) {
                battle = effects.setState(battle, ref(current), {
                    ...current.state,
                    attack,
                    scale: skill.pulseScale,
                });
            }
        }

        const unit = target.get(battle);

        return unit !== undefined && hasTargetable(unit)
            ? effects.install(battle, ref(unit), concealment, initial).state
            : battle;
    };
}

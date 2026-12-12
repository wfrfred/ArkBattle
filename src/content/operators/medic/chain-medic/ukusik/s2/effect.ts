import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import * as healing from "../../../../../../core/battle/resource/hp/healing/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as timer from "../../../../../../core/common/timer.js";
import * as effects from "../../../../../../core/effect/index.js";
import { camouflage } from "../../../../../../core/effects/visibility.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../../core/unit/index.js";
import type { Attachment } from "../../projectile.js";
import type { Target } from "../../targeting.js";
import type { Parameters } from "../parameters.js";

interface Recovery {
    readonly timer: timer.PeriodicTimer;
    readonly attack: number;
    readonly scale: number;
}

function recovery(attack: number, scale: number): effects.Definition<Recovery, Target> {
    return {
        id: "ukusik/sustained-healing",
        group: {
            id: "ukusik/sustained-healing",
            type: "EXTEND",
            partition: (battle, source) =>
                source === null ? null : (cardForUnit(battle, source) ?? source),
        },
        initialize: () => ({
            timer: timer.periodic(TICKS_PER_SECOND),
            attack,
            scale,
        }),
        onTick(battle, self) {
            const { attack, scale } = self.state;
            const next = timer.advance(self.state.timer, effects.resolveRate(battle, self));
            battle = effects.setState(battle, ref(self), { ...self.state, timer: next.timer });

            if (!next.triggered || !canReceiveHp(battle, self.ref.host)) {
                return battle;
            }

            const request = {
                source: self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null,
                target: self.ref.host,
                parameters: { power: attack, multiplier: scale },
            };

            return healing.heal(battle, request).state;
        },
    };
}

interface Concealment {
    readonly check: timer.PeriodicTimer;
    readonly child: Ref<effects.Effect> | null;
}

const checkInterval = 3;
const concealment: effects.Definition<Concealment, Target & Targetable> = {
    id: "ukusik/conditional-camouflage",
    group: { id: "ukusik/conditional-camouflage", type: "EXTEND" },
    initialize: () => ({ check: timer.periodic(checkInterval), child: null }),
    onTick(battle, self) {
        const reference = ref(self);
        const next = timer.advance(self.state.check, 1);
        battle = effects.setState(battle, reference, { ...self.state, check: next.timer });

        if (!next.triggered) {
            return battle;
        }

        const target = self.ref.host.get(battle)!;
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
                scopes: [reference],
                enabled: true,
                expiration: { type: "INFINITE" },
            });
            battle = installed.state;
            child = installed.value;
        }

        const current = reference.get(battle);

        return current?.lifecycle === "ACTIVE" && current.state.child !== child
            ? effects.setState(battle, reference, { ...current.state, child })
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
        battle = effects.install(battle, target, recovery(attack, skill.pulseScale), initial).state;

        const unit = target.get(battle);

        return unit !== undefined && hasTargetable(unit)
            ? effects.install(battle, ref(unit), concealment, initial).state
            : battle;
    };
}

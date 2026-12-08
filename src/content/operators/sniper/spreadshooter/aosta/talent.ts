import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Attachment } from "../attack.js";
import type { Parameters } from "./parameters.js";

interface Bleeding {
    readonly attack: number;
    readonly scale: number;
    readonly nextPulse: number;
}

const bleeding: effects.Definition<Bleeding, Unit & Vitality> = {
    id: "aosta/bleeding",
    group: { id: "aosta/bleeding", type: "EXTEND" },
    initialize: (battle) => ({
        attack: 0,
        scale: 0,
        nextPulse: battle.tick + TICKS_PER_SECOND,
    }),
    onTick(battle, self) {
        if (battle.tick < self.state.nextPulse) {
            return battle;
        }

        const target = self.ref.host.get(battle);
        if (target === undefined || !canReceiveHp(battle, self.ref.host)) {
            return battle;
        }

        const nextPulse =
            self.state.nextPulse +
            (Math.floor((battle.tick - self.state.nextPulse) / TICKS_PER_SECOND) + 1) *
                TICKS_PER_SECOND;
        battle = effects.setState(battle, ref(self), { ...self.state, nextPulse });

        if (blockable.hasBlockable(target) && target.blockable.relation !== null) {
            return battle;
        }

        const request = damage.createRequest({
            source: null,
            killer: self.source,
            target: self.ref.host,
            applyWay: "NONE",
            attackType: "BUFF",
            parameters: {
                type: "ARTS",
                attack: { power: self.state.attack, multiplier: self.state.scale },
            },
        });

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    },
};

export function bleedingAttachment(
    talent: NonNullable<Parameters["talent"]>,
    scale: number,
): Attachment {
    return (battle, source, target): BattleState => {
        const installed = effects.install(battle, target, bleeding, {
            source: ref(source),
            scopes: [],
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + talent.durationTicks },
            enabled: true,
        });
        battle = installed.state;
        const retained =
            installed.value === null ? undefined : effects.get(battle, installed.value, bleeding);
        if (retained === undefined || retained.lifecycle === "ENDING") {
            return battle;
        }

        const owner = retained.source?.get(battle);

        return effects.setState(battle, ref(retained), {
            ...retained.state,
            attack:
                owner !== undefined && hasOffense(owner)
                    ? resolveAttack(battle, owner)
                    : retained.state.attack,
            scale: talent.scale * scale,
        });
    };
}

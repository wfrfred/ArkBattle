import {
    applyDamage,
    calculateDamage,
    type Request,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import {
    install,
    ref as effectRef,
    setState,
    type Definition,
} from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { isAlive, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../../../core/unit/unit.js";

import { createNormal, type Attachment } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { bindAttachment } from "./talent.js";
import type { Ethan } from "./unit.js";

interface Poison {
    readonly nextPulse: number;
}

function poison(power: number): Definition<Poison, Unit & Vitality> {
    return {
        id: "ethan/poison",
        group: { id: "ethan/poison", type: "EXTEND" },
        initialize: (battle) => ({ nextPulse: battle.tick + TICKS_PER_SECOND }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextPulse) {
                return battle;
            }

            const host = self.ref.host.get(battle);
            if (host?.lifecycle !== "ACTIVE" || !isAlive(host)) {
                return battle;
            }

            const nextPulse =
                self.state.nextPulse +
                (Math.floor((battle.tick - self.state.nextPulse) / TICKS_PER_SECOND) + 1) *
                    TICKS_PER_SECOND;
            battle = setState(battle, effectRef(self), { nextPulse });
            const request: Request = {
                source: null,
                killer: self.source,
                target: self.ref.host,
                attackType: "BUFF",
                applyWay: "NONE",
                nature: "DAMAGE",
                hitRecovery: true,
                parameters: {
                    type: "ARTS",
                    attack: { power, multiplier: 1, addition: 0 },
                    penetration: { fixed: 0, proportional: 0 },
                },
            };

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    };
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    talent: Parameters["talent"],
) {
    const toxin = poison(skill.poisonDamage);
    const attach: Attachment = (battle, source, target) =>
        install(battle, target, toxin, {
            source: ref(source),
            scopes: [],
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + skill.poisonTicks },
            enabled: true,
        }).state;
    const attachments = talent === null ? [attach] : [attach, bindAttachment(talent)];
    const passive: SkillDefinition<object, object, Ethan> = {
        id: skill.id,
        sp: null,
        activation: null,
        initialize: (battle) => ({ state: battle, value: {} }),
    };

    return { action: createNormal(attachments), skill: passive };
}

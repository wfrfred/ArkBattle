import * as ep from "../../../../../core/battle/resource/ep/healing/index.js";
import * as hp from "../../../../../core/battle/resource/hp/healing/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { createHeal, projectile } from "../attack.js";
import { receive } from "../healing.js";
import type { Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

const mistId = "eyjafjalla-the-hvit-aska/mist";

interface Mist {
    readonly attack: number;
    readonly installedAt: number;
    readonly timer: PeriodicTimer;
}

type Recipient = Unit & Vitality;

function isMist(self: effects.Effect): self is effects.StackEffect<Mist, Recipient> {
    return self.definition.id === mistId;
}

function createMist(
    talent: NonNullable<Parameters["mist"]>,
    ratio: number,
    attack: number,
): effects.StackDefinition<Mist, Recipient> {
    return {
        id: mistId,
        group: {
            id: mistId,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: talent.maxStacks,
            maxEffectiveCount: null,
            refreshAtMax: true,
            expirationPolicy: "END",
        },
        initialize: (battle) => ({
            attack,
            installedAt: battle.tick,
            timer: periodic(TICKS_PER_SECOND),
        }),
        onTick(battle, self) {
            const target = self.ref.host;
            const recipient = target.get(battle);
            if (!recipient || !side("ALLY")(recipient)) {
                return effects.remove(battle, ref(self));
            }
            if (self.state.installedAt === battle.tick) {
                return battle;
            }

            const { timer, triggered } = advance(self.state.timer, 1);
            battle = effects.setState(battle, ref(self), { ...self.state, timer });

            if (!triggered) {
                return battle;
            }

            const power = self.state.attack * self.stackCount * talent.scale;
            const source = self.source;
            battle = hp.heal(battle, {
                source: source?.get(battle) ? source : null,
                target,
                parameters: { power, multiplier: 1 },
            }).state;
            const current = target.get(battle);
            if (!current || !living(current) || !hasElemental(current)) {
                return battle;
            }

            return ep.heal(battle, {
                source: source?.get(battle) ? source : null,
                target: ref(current),
                parameters: { power: power * ratio },
            }).state;
        },
    };
}

export function createDirect({ mist, ratio }: Parameters): typeof receive {
    if (mist === null) {
        return receive;
    }
    return (battle, source, target, data) => {
        const recipient = target.get(battle);
        if (!recipient || !living(recipient)) {
            return battle;
        }
        if (side("ALLY")(recipient)) {
            const caster = source.get(battle);
            const attack = caster === undefined ? data.attack : resolveAttack(battle, caster);
            const definition = createMist(mist, ratio, attack);
            const result = effects.install(battle, target, definition, {
                stackCount: 1,
                source,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + mist.durationTicks },
            });
            battle = result.state;
            const retained = result.value?.get(battle);
            if (
                retained &&
                retained.lifecycle !== "ENDING" &&
                retained.definition !== definition &&
                isMist(retained)
            ) {
                battle = effects.setState(battle, ref(retained), { ...retained.state, attack });
            }
        }

        return receive(battle, source, target, data);
    };
}

export function createNormal(ratio: number, direct: typeof receive) {
    return createHeal<Eyjafjalla>({
        id: "normal-heal",
        ratio,
        epFirst: false,
        launch: singleTarget.create(projectile("projectile_chr_agoat2"), direct),
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 40,
            triggers: [{ type: "RELEASE", offsetTicks: 12 }],
            minScale: 0.1,
            maxScale: 1,
        },
    });
}

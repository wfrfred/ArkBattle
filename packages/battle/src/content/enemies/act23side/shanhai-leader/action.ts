import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { hasImmunity, isSilenced } from "../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import {
    invisible,
    invisibleImmunity,
    type InvisibleDefinition,
} from "../../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import { createInvisibility } from "../../mechanics/invisibility.js";

const mark: effects.Definition<object, Unit> = {
    id: "shanhai-leader/ambush",
    group: { id: "shanhai-leader/ambush", type: "UNIQUE" },
    initialize: () => ({}),
};

function arm(battle: BattleState, host: Ref<Unit>) {
    if (hasImmunity(battle, host, invisibleImmunity) || hasEffectiveEffect(battle, host, mark)) {
        return battle;
    }

    return effects.install(battle, host, mark, {
        source: host,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        durable: false,
        resistable: false,
    }).state;
}

const check: effects.Definition<{ next: number }, Unit> = {
    id: "shanhai-leader/check",
    group: null,
    initialize: (battle) => ({ next: battle.tick + 3 }),
    onTick(battle, self) {
        if (battle.tick < self.state.next) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), { next: battle.tick + 3 });

        return arm(battle, self.ref.host);
    },
};

// 仅轮询依附隐匿，已取得的首击标记在受阻破隐后仍然保留。
const cloak: InvisibleDefinition = {
    ...invisible,
    onInstall(battle, self) {
        const host = self.ref.host;
        battle = effects.install(battle, host, check, {
            source: host,
            scopes: [ref(self)],
            expiration: { type: "INFINITE" },
            enabled: true,
            durable: true,
            resistable: false,
        }).state;

        return ref(self).get(battle) === undefined ? battle : arm(battle, host);
    },
};

export function ambush(scale: number) {
    const { hooks, reveal } = createInvisibility(secondsToTicks(3), cloak);
    const attack = createPrepared<object, { enhanced: boolean }, Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: selectBlocker(battle, host.get(battle)!),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 42,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                    },
                    hitType: "PHYSICAL",
                    data: {
                        enhanced:
                            hasEffectiveEffect(battle, host, mark) && !isSilenced(battle, host),
                    },
                },
            };
        },
        onStart(battle, host, self) {
            battle = faceTarget(battle, host, self);
            battle = reveal(battle, host);

            return self.state.round.data.enhanced
                ? effects.removeMatching(battle, host, (e) => e.definition === mark, "SPENT")
                : battle;
        },
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target,
                    attackHit: roundHit(round),
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: resolveAttack(battle, host.get(battle)!),
                            multiplier: round.data.enhanced ? scale : 1,
                        },
                    },
                }),
            ).state;
        },
    });

    return { attack, hooks };
}

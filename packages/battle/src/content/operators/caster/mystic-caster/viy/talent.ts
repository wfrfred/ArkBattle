import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Viy } from "./unit.js";

export function stance(p: Parameters) {
    const id = "viy/stance";
    const low = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ addition: p.speed })],
    });
    const high = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: p.attack })],
    });
    const charged = actions.setSpeedContribution({
        id: "viy/msc-y",
        group: null,
        value: [modifier({ addition: p.moduleSpeed })],
    });

    return (battle: BattleState, host: Ref<Viy>, energy: number) =>
        update(
            battle,
            host,
            compose(
                energy >= p.merge ? high : offense.removeAttackContribution(id),
                energy >= p.merge ? actions.removeSpeedContribution(id) : low,
                energy > 0 && p.moduleSpeed > 0
                    ? charged
                    : actions.removeSpeedContribution("viy/msc-y"),
            ),
        );
}

interface Art {
    readonly appliedAt: number;
    readonly timer: PeriodicTimer;
    readonly stacks: number;
}

export type Target = Unit & Vitality;

export function warArt(art: Parameters["art"]) {
    if (!art) {
        return null;
    }

    const id = "viy/war-art";
    const effect: effects.Definition<Art, Target> = {
        id,
        group: { id, type: "EXTEND", partition: (_battle, source) => source },
        initialize: (battle) => ({
            appliedAt: battle.tick,
            timer: periodic(TICKS_PER_SECOND),
            stacks: 0,
        }),
        onTick(battle, self) {
            if (battle.tick === self.state.appliedAt) {
                return battle;
            }

            const { triggered, timer } = advance(self.state.timer, 1);
            battle = effects.setState(battle, effects.ref(self), { ...self.state, timer });

            if (!triggered) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: self.source?.get(battle) ? self.source : null,
                    killer: self.source,
                    target: self.ref.host,
                    attackHit: null,
                    attackType: "NORMAL",
                    applyWay: "NONE",
                    parameters: { type: "ARTS", attack: { power: art.power * self.state.stacks } },
                }),
            ).state;
        },
    };

    return {
        marked: (battle: BattleState, source: Ref<Viy>, target: Ref<Unit>) =>
            effects
                .forHost(battle, target)
                .some(
                    (e) =>
                        e.definition === effect && e.source === source && e.lifecycle === "ACTIVE",
                ),
        apply(battle: BattleState, source: Ref<Viy>, target: Ref<Target>, stacks: number) {
            const installed = effects.install(battle, target, effect, {
                source,
                scopes: [],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: effects.duration(art.durationTicks),
            });
            battle = installed.state;
            const current = installed.value && effects.get(battle, installed.value, effect);

            return current
                ? effects.setState(battle, effects.ref(current), {
                      ...current.state,
                      stacks: Math.min(art.limit, current.state.stacks + stacks),
                  })
                : battle;
        },
    };
}

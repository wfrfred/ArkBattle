import { createRequest, deal } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { duration, install, setState, type Definition } from "../../../../core/effect/index.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { deathBlast } from "../../mechanics/death-projectile.js";
import type { Parameters } from "./parameters.js";

interface Slow {
    readonly timer: PeriodicTimer;
    readonly addition: number;
}

function speed(id: number, addition: number) {
    return action.setSpeedContribution({
        id: `@effect/${id}/attack-speed`,
        group: null,
        value: [modifier({ addition })],
    });
}

export function explosion({
    durationTicks,
    intervalTicks,
    attackSpeedDown,
    attackSpeedStep,
}: Parameters) {
    const slow: Definition<Slow, Unit & action.ActionCapability> = {
        id: "waregeist-teapot/attack-speed-down",
        group: null,
        initialize: () => ({ timer: periodic(intervalTicks), addition: attackSpeedDown }),
        onEnable: (battle, self) =>
            update(battle, self.ref.host, speed(self.id, self.state.addition)),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state.timer, 1);
            const addition = self.state.addition + (triggered ? attackSpeedStep : 0);
            battle = setState(battle, ref(self), { timer, addition });

            return triggered ? update(battle, self.ref.host, speed(self.id, addition)) : battle;
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.removeSpeedContribution(`@effect/${self.id}/attack-speed`),
            ),
    };

    return deathBlast({
        id: "waregeist-teapot/death-boom",
        projectileId: "projectile_enemy_sfhu_boom",
        radius: 1.25,
        hit(battle, source, target, power) {
            const unit = target.get(battle);
            if (unit !== undefined && action.hasAction(unit)) {
                battle = install(battle, ref(unit), slow, {
                    source,
                    scopes: [],
                    expiration: duration(durationTicks),
                    enabled: true,
                    resistable: true,
                    durable: false,
                }).state;
            }
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return deal(
                battle,
                createRequest({
                    source: null,
                    killer: source,
                    target,
                    attackType: "SPLASH",
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: { type: "ARTS", attack: { power } },
                }),
            ).state;
        },
    });
}

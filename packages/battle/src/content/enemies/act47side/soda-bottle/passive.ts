import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { install, setState, type Definition } from "../../../../core/effect/index.js";
import { isBound, isStunned } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { blockable, type Blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { hasVitality, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { periodicFixedHpLoss, type LossState } from "../../../common/effects/hp-loss.js";
import type { Parameters } from "./parameters.js";

interface Acceleration {
    readonly timer: PeriodicTimer;
    readonly stacks: number;
}

export function passive({ lossPerSecond, intervalTicks, speedBonus, limit }: Parameters) {
    const loss: Definition<LossState, Unit & Vitality> = {
        id: "soda-bottle/loss",
        group: null,
        ...periodicFixedHpLoss(lossPerSecond * 0.1, secondsToTicks(0.1)),
    };
    const id = "soda-bottle/acceleration";
    const speed: Definition<Acceleration, Unit & Blockable & locomotion.Locomotion> = {
        id,
        group: null,
        initialize: () => ({ timer: periodic(intervalTicks), stacks: 0 }),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state.timer, 1);
            if (!triggered) {
                return setState(battle, ref(self), { ...self.state, timer });
            }

            const host = self.ref.host;
            const blocked = host.get(battle)!.blockable.relation !== null;
            const reset = blocked || isBound(battle, host) || isStunned(battle, host);
            const stacks = reset ? 0 : Math.min(limit, self.state.stacks + 1);
            battle = setState(battle, ref(self), { timer, stacks });

            // Holder 3806 clears the counter while blocked but skips the attribute write.
            return blocked
                ? battle
                : update(
                      battle,
                      host,
                      locomotion.setSpeedContribution({
                          id,
                          group: null,
                          value: [modifier({ multiplier: stacks * speedBonus })],
                      }),
                  );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, locomotion.removeSpeedContribution(id)),
    };

    return Hooks.empty().set(entered, {
        id: "soda-bottle/passive",
        priority: 0,
        invoke(battle, self) {
            if (
                hasVitality(self) &&
                blockable.hasBlockable(self) &&
                locomotion.hasLocomotion(self)
            ) {
                const host = ref(self);
                const options = {
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                } as const;
                battle = install(battle, host, loss, { ...options, source: null }).state;
                battle = install(battle, host, speed, { ...options, source: host }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

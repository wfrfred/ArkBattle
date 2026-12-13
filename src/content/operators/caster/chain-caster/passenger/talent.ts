import { create as modifier } from "../../../../../core/common/modifier.js";
import * as timer from "../../../../../core/common/timer.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as effects from "../../../../../core/effect/index.js";
import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hpRatio } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    setHook,
    removeHook,
    ref,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { presentEnemy } from "../../../../common/targeting.js";
import { slow, type Attachment, type Target } from "../projectile.js";
import type { Parameters } from "./parameters.js";

export function attachments(
    ticks: number,
    analysis: Parameters["analysis"],
): readonly Attachment[] {
    const sluggish = slow(ticks);
    if (analysis === null) {
        return [sluggish];
    }

    const id = "passenger/mechanism-analysis";
    const mark: effects.Definition<object, Target> = {
        id,
        group: { id, type: "DEFAULT", priority: 0, partition: (_battle, source) => source },
        initialize: () => ({}),
        onInstall(battle, self) {
            const source = self.source;
            const marker = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(receiving, {
                    id: `@effect/${self.id}/analysis`,
                    priority: 0,
                    invoke(current, context, pending) {
                        if (
                            marker.get(current)?.lifecycle !== "ACTIVE" ||
                            pending.type !== "NORMAL" ||
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            context.request.source !== source
                        ) {
                            return { state: current, value: pending };
                        }

                        return {
                            state: current,
                            value: { ...pending, amount: pending.amount * analysis.scale },
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(battle, self.ref.host, removeHook(receiving, `@effect/${self.id}/analysis`)),
    };

    return [
        sluggish,
        (battle, source, target) => {
            if (source === null || hpRatio(target.get(battle)!) < analysis.threshold) {
                return battle;
            }

            return effects.install(battle, target, mark, {
                source,
                enabled: true,
                scopes: [],
                resistable: false,
                durable: false,
                expiration: effects.duration(analysis.durationTicks),
            }).state;
        },
    ];
}

type Host = Unit & offense.Offense & skills.SkillCapability;

interface Solitude {
    readonly timer: timer.PeriodicTimer;
    readonly alone: boolean;
}

export function createHooks(lone: Parameters["lone"]) {
    if (lone === null) {
        return Hooks.empty();
    }

    const id = "passenger/lone-soldier";
    const attack = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: lone.attack })],
    });
    const enable =
        lone.recovery === 0
            ? attack
            : compose(
                  attack,
                  skills.setSpContribution("recoverySpeed", {
                      id,
                      group: null,
                      value: [modifier({ addition: lone.recovery })],
                  }),
              );
    const disable = compose(
        offense.removeAttackContribution(id),
        skills.removeSpContribution("recoverySpeed", id),
    );
    const definition: effects.Definition<Solitude, Host> = {
        id,
        group: null,
        initialize: () => ({ timer: timer.periodic(secondsToTicks(0.2)), alone: false }),
        onTick(battle, self) {
            const next = timer.advance(self.state.timer, effects.resolveRate(battle, self));
            const host = self.ref.host;
            const alone = next.triggered
                ? !all(battle)
                      .filter(presentEnemy)
                      .some(targeting.inRange(host.get(battle)!.position, lone.range))
                : self.state.alone;
            battle = effects.setState(battle, ref(self), { timer: next.timer, alone });

            return alone === self.state.alone
                ? battle
                : update(battle, host, alone ? enable : disable);
        },
        onDisable(battle, self) {
            if (!self.state.alone) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), { ...self.state, alone: false });

            return update(battle, self.ref.host, disable);
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, unit) {
            if (!offense.hasOffense(unit) || !skills.hasSkill(unit)) {
                return { state: battle, value: undefined };
            }

            return {
                state: effects.install(battle, ref(unit), definition, {
                    source: ref(unit),
                    enabled: true,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}

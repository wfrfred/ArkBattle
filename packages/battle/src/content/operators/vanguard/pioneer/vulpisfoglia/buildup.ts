import { dp } from "../../../../../core/battle/deployment/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { deploymentOf } from "../../../../../core/unit/capability/classification/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

interface State {
    readonly readyAt: number | null;
}

type Host = Unit & vitality.Vitality;

export function buildupHooks(talent: NonNullable<Parameters["buildup"]>): Hooks {
    const buildup: effects.Definition<State, Host> = {
        id: "vulpisfoglia/buildup",
        group: null,
        initialize: (battle) => ({ readyAt: battle.tick + talent.waitTicks }),
        onEnable(battle, self) {
            const effect = ref(self);
            const host = self.ref.host;
            const id = `@effect/${self.id}/buildup`;
            const deployment = deploymentOf(host.get(battle)!);
            if (deployment) {
                battle = dp.setRecoverySpeedContribution(battle, deployment, {
                    id,
                    group: null,
                    value: modifier({ finalScaler: talent.dpScale }),
                });
            }

            battle = effects.setState(battle, effect, { readyAt: battle.tick + talent.waitTicks });

            return update(
                battle,
                host,
                setHook(damage.targetApplied, {
                    id,
                    priority: 0,
                    invoke(battle, { request }) {
                        if (
                            request.nature === "LOSS" ||
                            effect.get(battle)?.lifecycle !== "ACTIVE"
                        ) {
                            return { state: battle, value: undefined };
                        }

                        battle = effects.setState(battle, effect, {
                            readyAt: battle.tick + talent.waitTicks,
                        });

                        return {
                            state: update(
                                battle,
                                host,
                                vitality.removeContribution("recoveryRatio", id),
                            ),
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onTick(battle, self) {
            const id = `@effect/${self.id}/buildup`;
            if (self.state.readyAt === null || battle.tick < self.state.readyAt) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), { readyAt: null });

            return update(
                battle,
                self.ref.host,
                vitality.setContribution("recoveryRatio", {
                    id,
                    group: null,
                    value: [modifier({ addition: talent.recoveryRatio })],
                }),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/buildup`;

            const deployment = deploymentOf(self.ref.host.get(battle)!);
            if (deployment) {
                battle = dp.removeRecoverySpeedContribution(battle, deployment, id);
            }

            return update(
                battle,
                self.ref.host,
                compose(
                    removeHook(damage.targetApplied, id),
                    vitality.removeContribution("recoveryRatio", id),
                ),
            );
        },
    };

    return Hooks.empty().set(entered, {
        id: buildup.id,
        priority: 0,
        invoke(battle, self) {
            if (!vitality.hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            return {
                state: effects.install(battle, ref(self), buildup, {
                    source: ref(self),
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state,
                value: undefined,
            };
        },
    });
}

import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as effects from "../../../../core/effect/index.js";
import { hasImmunity, trembleImmunity } from "../../../../core/effects/abnormal/index.js";
import { hasRank, side } from "../../../../core/unit/capability/classification/index.js";
import { activationStarted, hasSkill } from "../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import {
    optional,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { applyTremble } from "../../../common/effects/tremble.js";
import { disarmed } from "../../mechanics/disarmed.js";
import type { Parameters } from "./parameters.js";

type Wand = Extract<Parameters, { id: "enemy_10030_vtwand" }>;

type Listener = effects.Definition<object, Unit>;

export function enemyWand(disarmTicks: number): Listener {
    return {
        id: "londinium-equipment/enemy-wand",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(damage.sourceOutput, {
                    id: `@effect/${self.id}/disarm`,
                    priority: 0,
                    invoke(battle, { request }, amount) {
                        battle = effects.remove(battle, ref(self), "TRIGGERED");

                        if (request.attackHit !== "HIT_FAILED") {
                            battle = effects.install(battle, request.target, disarmed, {
                                source: host,
                                scopes: [],
                                expiration: effects.duration(disarmTicks),
                                enabled: true,
                                resistable: false,
                                durable: false,
                            }).state;
                        }

                        return { state: battle, value: amount };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.sourceOutput, `@effect/${self.id}/disarm`),
            ),
    };
}

function strike(battle: BattleState, request: damage.Request, wand: Wand) {
    const { source, target, attackHit } = request;
    battle = damage.deal(
        battle,
        damage.createRequest({
            source: null,
            target,
            applyWay: "NONE",
            attackHit: null,
            parameters: { type: "ARTS", attack: { power: wand.power } },
        }),
    ).state;
    const current = target.get(battle);
    if (
        !source ||
        !current ||
        !living(current) ||
        !hasRank(current) ||
        attackHit === "HIT_FAILED" ||
        hasImmunity(battle, target, trembleImmunity)
    ) {
        return battle;
    }

    return applyTremble(battle, source, target, wand.trembleTicks);
}

function observeOutput(wand: Wand, window: Listener | null): Listener {
    const id = window ? "londinium-equipment/wait" : "londinium-equipment/window";

    return {
        id,
        group: { id: "londinium-equipment/operator-strike", type: "UNIQUE" },
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(damage.sourceOutput, {
                    id: `@effect/${self.id}/strike`,
                    priority: 0,
                    invoke(battle, { request }, amount) {
                        if (window) {
                            battle = effects.remove(battle, ref(self), "TRIGGERED");
                        }

                        const target = request.target.get(battle);
                        if (!target || side("ALLY")(target)) {
                            return { state: battle, value: amount };
                        }
                        if (window) {
                            battle = effects.install(battle, host, window, {
                                source: host,
                                scopes: [],
                                expiration: effects.duration(wand.windowTicks),
                                enabled: true,
                                resistable: false,
                                durable: false,
                            }).state;
                        }

                        return { state: strike(battle, request, wand), value: amount };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.sourceOutput, `@effect/${self.id}/strike`),
            ),
    };
}

export function operatorWand(wand: Wand): Listener {
    const window = observeOutput(wand, null);
    const waiting = observeOutput(wand, window);

    return {
        id: "londinium-equipment/operator-wand",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                optional(
                    hasSkill,
                    setHook(activationStarted, {
                        id: `@effect/${self.id}/arm`,
                        priority: 0,
                        invoke(battle) {
                            const { state } = effects.install(battle, host, waiting, {
                                source: host,
                                scopes: [ref(self)],
                                expiration: { type: "INFINITE" },
                                enabled: true,
                                resistable: false,
                                durable: false,
                            });

                            return { state, value: undefined };
                        },
                    }),
                ),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(hasSkill, removeHook(activationStarted, `@effect/${self.id}/arm`)),
            ),
    };
}

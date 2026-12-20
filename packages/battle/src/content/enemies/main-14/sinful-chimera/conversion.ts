import { create as modifier } from "../../../../core/common/modifier.js";
import { install, removeMatching } from "../../../../core/effect/index.js";
import {
    bind,
    disarm,
    forceDisarm,
    palsying,
    silenceableAction,
} from "../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import {
    setAttackContribution,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { ref, update } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import { periodicPassive } from "../../common/periodic.js";
import { mark, type originiumAura } from "./aura.js";

type Aura = ReturnType<typeof originiumAura>;

const sources = ["enemy_bigstorm[mark]", "buff_originum[tile]", mark];

export function conversion(aura: Aura, attackBoost: number) {
    const change: action.Definition<object, object, Sided & Offense> = {
        id: "triggerAnim",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: {} }),
        onStart(battle, host, self) {
            battle = reportAction(battle, self);
            battle = action.cancelForUnit(
                battle,
                host,
                "MODE_CHANGED",
                (_state, context) => context.definition.normalAttack,
            );

            for (const effect of [bind, disarm, forceDisarm]) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = install(battle, host, effect, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return battle;
        },
        onTick: (battle, _host, self) =>
            battle.tick - self.startedAtTick >= 55 ? action.finish(battle, ref(self)) : battle,
        onEnd(battle, host) {
            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            // Holder 3579 switches on the casting buff's finish, including interruption.
            battle = update(
                battle,
                host,
                setAttackContribution({
                    id: "sinful-chimera/boost",
                    group: null,
                    value: [modifier({ addition: attackBoost })],
                }),
            );

            return install(battle, host, aura, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            }).state;
        },
    };

    return silenceableAction(change, "BLOCK_START");
}

export function detectPollution(change: ReturnType<typeof conversion>, aura: Aura) {
    return periodicPassive("sinful-chimera/exposure", 15, (battle, unit) => {
        const host = ref(unit);
        if (
            !action.hasAction(unit) ||
            hasEffectiveEffect(battle, host, aura) ||
            action.hasExecution(battle, ref(unit), change.id) ||
            !sources.some((id) => hasEffectiveEffect(battle, host, { id }))
        ) {
            return battle;
        }

        battle = removeMatching(battle, host, (e) => e.definition.id === palsying.id, "TRIGGERED");
        const started = action.start(battle, ref(unit.action.actions.get(change)!));

        return started.value === null
            ? started.state
            : action.advance(started.state, started.value);
    });
}

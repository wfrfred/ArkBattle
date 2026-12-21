import { create as modifier } from "../../../../core/common/modifier.js";
import { duration, install } from "../../../../core/effect/index.js";
import { blockFree } from "../../../../core/effects/abnormal/index.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { setSpeedContribution } from "../../../../core/unit/capability/locomotion/index.js";
import * as route from "../../../../core/unit/capability/route/index.js";
import { hpRatio, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, update } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import type { Parameters } from "./parameters.js";

function skipStops(context: route.Context) {
    const { plan, index, current } = context;
    const checkpoints = plan.checkpoints
        .slice(index)
        .filter((cp) => cp.type === "MOVE" || cp.type === "DISAPPEAR" || cp.type === "APPEAR");
    // An active MOVE already owns its random offset.
    if (current?.type === "MOVE") {
        checkpoints[0] = current;
    }

    return route.reassign(route.ref(context), { ...plan, checkpoints });
}

const runId = "start-run";

export function isRunning(self: action.ActionCapability) {
    const state = self.action.actions.get(runId)!.state;

    return "running" in state && state.running === true;
}

export function startRun({
    speedScale,
    freeTicks,
    cooldownTicks,
}: Parameters): action.Definition<{ running: boolean }, object, route.Route & Vitality> {
    return {
        id: runId,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: { running: false } }),
        prepare(state, host, self) {
            const unit = host.get(state)!;

            return {
                state,
                value:
                    self.state.running ||
                    hpRatio(unit) > 0.5 ||
                    action.hasExecution(state, host, null)
                        ? null
                        : {},
            };
        },
        onStart: (battle, _host, self) => reportAction(battle, self),
        onTick: (battle, _host, self) =>
            battle.tick - self.startedAtTick >= 30 ? action.finish(battle, ref(self)) : battle,
        onEnd(battle, host, _execution, ability, end) {
            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (end.type === "FINISHED") {
                battle = update(battle, host, skipStops(route.ordinaryContext(host.get(battle)!)));

                if (host.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
            }

            battle = action.setState(battle, ability, { running: true });
            battle = update(
                battle,
                host,
                setSpeedContribution({
                    id: "domesticated-originium-slug/run",
                    group: null,
                    value: [modifier({ finalScaler: speedScale })],
                }),
            );

            return install(battle, host, blockFree, {
                source: host,
                scopes: [],
                expiration: duration(freeTicks),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    };
}

import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { barrier } from "../../../../core/effects/protection/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveMaxHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import * as timed from "../../../common/actions/timed.js";
import type { Parameters } from "./parameters.js";

interface Shield {
    readonly current: Ref<effects.Effect> | null;
}

export function refreshShield({ cooldownTicks, hpRatio }: Parameters["shield"]) {
    return timed.create<Shield, object, Vitality, "REFRESH">({
        id: "refreshshield",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        scalePeriod: null,
        initialize: (battle) => ({ state: battle, value: { current: null } }),
        prepare: (battle) => ({
            state: battle,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks: 28,
                    triggers: [{ type: "REFRESH", offsetTicks: 9 }],
                },
            },
        }),
        onStart: timed.reportStart,
        onTrigger(battle, host, _self, action) {
            const unit = host.get(battle)!;
            const amount = resolveMaxHp(unit.definition.vitality, unit.vitality) * hpRatio;
            const previous = action.get(battle)!.state.current;
            if (previous !== null) {
                battle = effects.remove(battle, previous, "REPLACED");
            }

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const installed = effects.install(battle, host, barrier(amount), {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            });

            return action.get(installed.state) === undefined
                ? installed.state
                : actions.setState(installed.state, action, { current: installed.value });
        },
        onEnd: (battle, _host, _self, action) => actions.resetCooldown(battle, action),
    });
}

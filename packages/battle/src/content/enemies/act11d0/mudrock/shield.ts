import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { stunImmunity } from "../../../../core/effects/abnormal/index.js";
import { barrier, unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import * as timed from "../../../common/actions/timed.js";
import type { Parameters } from "./parameters.js";

const id = "mudrock/shield-bonus";
const removeBonus = compose(
    vitality.removeMaxHpContribution(id),
    actions.removeSpeedContribution(id),
);

interface Shield {
    readonly layers: readonly Ref<effects.Effect>[];
}

function replaceShield(
    battle: BattleState,
    host: Ref<Unit & vitality.Vitality & actions.ActionCapability>,
    action: Ref<actions.Action<Shield>>,
    { capacity, maxHpBonus, speedBonus }: Parameters["initialShield"],
) {
    for (const previous of action.get(battle)!.state.layers) {
        battle = effects.remove(battle, previous, "REFRESH_SHIELD");
    }

    const layer = barrier(capacity, true, 0, ["ARTS"]);
    const last: typeof layer = {
        ...layer,
        onEnd(state, self, reason) {
            state = layer.onEnd?.(state, self, reason) ?? state;

            return reason !== "REFRESH_SHIELD" && host.get(state)?.lifecycle === "ACTIVE"
                ? update(state, host, removeBonus)
                : state;
        },
    };

    const layers: Ref<effects.Effect>[] = [];

    for (const definition of [layer, layer, last]) {
        if (host.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const installed = effects.install(battle, host, definition, {
            source: host,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        });
        battle = installed.state;

        if (installed.value !== null) {
            layers.push(installed.value);
        }
    }

    if (host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = actions.setState(battle, action, { layers });

    if (layers.at(-1)?.get(battle)?.definition !== last) {
        return update(battle, host, removeBonus);
    }

    return update(
        battle,
        host,
        compose(
            vitality.setMaxHpContribution({
                id,
                group: null,
                value: [modifier({ multiplier: maxHpBonus })],
            }),
            actions.setSpeedContribution({
                id,
                group: null,
                value: [modifier({ addition: speedBonus })],
            }),
        ),
    );
}

export function createShield({ initialShield, refresh: skill }: Parameters) {
    const refresh = timed.create<Shield, object, vitality.Vitality & Shiftable, "REFRESH">({
        id: "RefreshShield",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: skill.cooldownTicks },
        scalePeriod: null,
        initialize: (state) => ({ state, value: { layers: [] } }),
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks: 40,
                    triggers: [{ type: "REFRESH", offsetTicks: 22 }],
                },
            },
        }),
        onStart(battle, host, self) {
            battle = timed.reportStart(battle, host, self);

            for (const immunity of [unbalanceImmunity, stunImmunity]) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = effects.install(battle, host, immunity, {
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
        onTrigger: (battle, host, _self, action) =>
            replaceShield(battle, host, action, skill.shield),
        onEnd: (battle, _host, _self, action) => actions.resetCooldown(battle, action),
    });

    const initial = Hooks.empty().set(entered, {
        id: "mudrock/initial-shield",
        priority: 0,
        invoke(battle, self) {
            if (vitality.hasVitality(self) && actions.hasAction(self)) {
                const action = self.action.actions.get(refresh)!;
                battle = replaceShield(battle, ref(self), ref(action), initialShield);
            }

            return { state: battle, value: undefined };
        },
    });

    return { initial, refresh };
}

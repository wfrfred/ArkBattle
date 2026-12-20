import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { invisible } from "../../../../core/effects/visibility.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { blockable, type Blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { entered, update, type Unit } from "../../../../core/unit/index.js";
import { periodicPassive } from "../../common/periodic.js";
import type { Parameters } from "./parameters.js";

const modeId = "diver/swim";

export function swimming(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .some((effect) => effect.definition.id === modeId && effect.lifecycle === "ACTIVE");
}

function hide(battle: BattleState, host: Ref<Unit>) {
    const unit = host.get(battle);
    const mode = effects
        .forHost(battle, host)
        .find((effect) => effect.definition.id === modeId && effect.lifecycle === "ACTIVE");
    if (
        mode === undefined ||
        unit?.lifecycle !== "ACTIVE" ||
        !hasTargetable(unit) ||
        !blockable.hasBlockable(unit) ||
        unit.blockable.relation !== null
    ) {
        return battle;
    }

    return effects.install(battle, ref(unit), cloak, {
        source: host,
        scopes: [ref(mode)],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

const cloak = { ...invisible };
const recovery: effects.Definition<object, Unit & Blockable> = {
    id: "diver/recovery",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self, reason) => (reason === "EXPIRED" ? hide(battle, self.ref.host) : battle),
};

export function dive({ attackBonus }: Parameters) {
    const mode: effects.Definition<object, Unit & offense.Offense> = {
        id: modeId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            battle = update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ multiplier: attackBonus })],
                }),
            );

            return hide(battle, self.ref.host);
        },
        onDisable(battle, self) {
            battle = effects.removeMatching(
                battle,
                self.ref.host,
                (e) => e.definition === cloak || e.definition === recovery,
                "SWIM_ENDED",
            );

            return update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            );
        },
    };

    const check = periodicPassive("diver/check-water", secondsToTicks(0.2), (battle, unit) => {
        const host = ref(unit);
        // The controller retains the contact while its penalties are inactive.
        const wet = effects
            .forHost(battle, host)
            .some(
                (effect) =>
                    effect.definition.id === "terrain/deepsea" && effect.lifecycle === "INACTIVE",
            );
        if (!wet) {
            return effects.removeMatching(battle, host, (e) => e.definition === mode, "LEFT_WATER");
        }
        if (
            effects
                .forHost(battle, host)
                .some((e) => e.definition === mode && e.lifecycle !== "ENDING") ||
            !offense.hasOffense(unit)
        ) {
            return battle;
        }

        return effects.install(battle, ref(unit), mode, {
            source: host,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            durable: false,
            resistable: false,
        }).state;
    });

    return Hooks.empty()
        .set(entered, {
            id: "diver/dive",
            priority: 0,
            invoke: (battle, unit) => ({
                state: effects.setEnableRestriction(battle, ref(unit), {
                    id: "diver/dive",
                    group: null,
                    value: {
                        allows: (_battle, { self }) => self.definition.id !== "terrain/deepsea",
                    },
                }),
                value: undefined,
            }),
        })
        .set(blockable.acquired, {
            id: modeId,
            priority: 0,
            invoke: (battle, { host }) => ({
                state: effects.removeMatching(
                    battle,
                    host,
                    (e) => e.definition === cloak || e.definition === recovery,
                    "BLOCKED",
                ),
                value: undefined,
            }),
        })
        .set(blockable.released, {
            id: modeId,
            priority: 0,
            invoke(battle, { host }) {
                const current = effects
                    .forHost(battle, host)
                    .find((e) => e.definition === mode && e.lifecycle === "ACTIVE");
                if (current === undefined) {
                    return { state: battle, value: undefined };
                }

                return {
                    state: effects.install(battle, host, recovery, {
                        source: host,
                        scopes: [ref(current)],
                        expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(3) },
                        enabled: true,
                        durable: false,
                        resistable: false,
                    }).state,
                    value: undefined,
                };
            },
        })
        .merge(check);
}

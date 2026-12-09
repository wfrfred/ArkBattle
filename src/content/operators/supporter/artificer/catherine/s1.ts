import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skill from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { shieldAmount } from "./summons/shield/effect.js";
import type { Skill } from "./parameters.js";
import type { Catherine } from "./unit.js";

type Host = Unit & vitality.Vitality & offense.Offense;

type S1 = Extract<Skill, { type: "S1" }>;

const s1Id = "catherine/s1-attributes";

function attributes(parameters: S1): effects.Definition<object, Host> {
    return {
        id: s1Id,
        group: { id: s1Id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("defense", {
                        id: s1Id,
                        group: null,
                        value: [modifier({ multiplier: parameters.defense })],
                    }),
                    offense.setAttackContribution({
                        id: s1Id,
                        group: null,
                        value: [modifier({ multiplier: parameters.attack })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", s1Id),
                    offense.removeAttackContribution(s1Id),
                ),
            ),
    };
}

interface AttributeAuraState {
    readonly due: number;
    readonly recipients: ReadonlyMap<Ref<Unit>, Ref<effects.Effect>>;
}

function attributeAura(parameters: S1): effects.Definition<AttributeAuraState, Unit> {
    const bonus = attributes(parameters);

    function refresh(
        battle: BattleState,
        self: effects.Effect<AttributeAuraState, Unit>,
    ): BattleState {
        if (battle.tick < self.state.due) {
            return battle;
        }

        const reference = ref(self);
        const recipients = new Map(self.state.recipients);

        for (const [target, child] of recipients) {
            if (target === self.ref.host || shieldAmount(battle, target) > 0) {
                if (child.get(battle) !== undefined) {
                    continue;
                }
            }

            battle = effects.remove(battle, child);
            recipients.delete(target);
        }
        for (const unit of all(battle)) {
            const target = ref(unit);
            if (
                recipients.has(target) ||
                unit.lifecycle !== "ACTIVE" ||
                (target !== self.ref.host && shieldAmount(battle, target) <= 0) ||
                !vitality.hasVitality(unit) ||
                !offense.hasOffense(unit)
            ) {
                continue;
            }

            const installed = effects.install(battle, ref(unit), bonus, {
                source: self.ref.host,
                scopes: [reference],
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            });
            battle = installed.state;

            if (reference.get(battle)?.lifecycle !== "ACTIVE") {
                return installed.value === null ? battle : effects.remove(battle, installed.value);
            }

            if (installed.value !== null) {
                recipients.set(target, installed.value);
            }
        }

        return effects.setState(battle, reference, {
            recipients,
            due: battle.tick + secondsToTicks(0.2),
        });
    }

    return {
        id: "catherine/s1-aura",
        group: null,
        initialize: () => ({ recipients: new Map(), due: 0 }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            for (const child of self.state.recipients.values()) {
                battle = effects.remove(battle, child);
            }

            return effects.setState(battle, ref(self), { due: 0, recipients: new Map() });
        },
    };
}

export function createS1(parameters: S1): skill.Definition<object, object, Catherine> {
    const aura = attributeAura(parameters);

    return {
        id: parameters.id,
        sp: parameters.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "PASSIVE",
            startup: null,
            requirement: 0,
            cost: 0,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host, active) =>
                effects.install(battle, host, aura, {
                    source: host,
                    scopes: [ref(active)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
        },
    };
}

import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skill from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { activeShield, refill, shieldAmount } from "./summons/shield/effect.js";
import type { Skill } from "./parameters.js";
import type { Catherine } from "./unit.js";

type Host = Unit & vitality.Vitality & offense.Offense;

type S1 = Extract<Skill, { type: "S1" }>;

type S2 = Extract<Skill, { type: "S2" }>;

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

interface RecoveryState {
    readonly scanAt: number;
    readonly targets: ReadonlyMap<Ref<Unit>, number>;
}

function recoveryAura(parameters: S2): effects.Definition<RecoveryState, Unit> {
    return {
        id: "catherine/s2-aura",
        group: null,
        initialize: () => ({ scanAt: 0, targets: new Map() }),
        onTick(battle, self) {
            let { scanAt } = self.state;
            const { targets } = self.state;
            const next = new Map(targets);
            if (battle.tick >= scanAt) {
                for (const target of targets.keys()) {
                    if (activeShield(battle, target) === undefined) {
                        next.delete(target);
                    }
                }
                for (const unit of all(battle)) {
                    const target = ref(unit);
                    if (!next.has(target) && activeShield(battle, target) !== undefined) {
                        next.set(target, battle.tick + parameters.intervalTicks);
                    }
                }

                scanAt = battle.tick + secondsToTicks(0.1);
            }
            for (const [target, due] of next) {
                if (battle.tick < due) {
                    continue;
                }

                const shield = activeShield(battle, target);
                if (shield !== undefined) {
                    battle = refill(battle, shield, parameters.recoveryRatio);
                }

                next.set(target, battle.tick + parameters.intervalTicks);
            }

            return effects.setState(battle, ref(self), { scanAt, targets: next });
        },
    };
}

export function createS2(parameters: S2, normalId: string) {
    const { id, sp, durationTicks, cost } = parameters;
    const opening = startup.create("catherine/skill-startup", 13);
    const aura = recoveryAura(parameters);
    const defense = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: parameters.defense })],
    });
    const maxHp = vitality.setMaxHpContribution({
        id,
        group: null,
        value: [modifier({ multiplier: parameters.maxHp })],
    });
    const definition: skill.Definition<object, object, Catherine> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, compose(defense, maxHp)), host, normalId);

                if (
                    ref(active).get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                return effects.install(battle, host, aura, {
                    source: host,
                    scopes: [ref(active)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd: (battle, host) =>
                resetAttack(
                    update(
                        battle,
                        host,
                        compose(
                            vitality.removeContribution("defense", id),
                            vitality.removeMaxHpContribution(id),
                        ),
                    ),
                    host,
                    normalId,
                ),
        },
    };

    const select: NonNullable<Catherine["definition"]["action"]["select"]> = (battle, self) => ({
        state: battle,
        value: self.skill.activation?.lifecycle === "ACTIVE" ? [] : [normalId],
    });

    return { definition, opening, select };
}

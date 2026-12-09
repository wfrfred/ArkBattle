import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as skill from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { activeShield, refill } from "./summons/shield/effect.js";
import type { Skill } from "./parameters.js";
import type { Catherine } from "./unit.js";

type S2 = Extract<Skill, { type: "S2" }>;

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
                    battle = refill(battle, ref(shield), parameters.recoveryRatio);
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

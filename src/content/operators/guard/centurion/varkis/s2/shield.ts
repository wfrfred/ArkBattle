import * as healing from "../../../../../../core/battle/resource/hp/healing/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import {
    install,
    get,
    setState,
    type Definition,
    type Effect,
} from "../../../../../../core/effect/index.js";
import {
    barrier,
    setBarrierAmount,
    type BarrierState,
} from "../../../../../../core/effects/protection.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import { Hooks } from "../../../../../../core/hook.js";
import {
    hasSkill,
    type SkillCapability,
} from "../../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    resolveMaxHp,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../../core/unit/index.js";
import type { Parameters } from "../parameters.js";

type Host = units.Unit & Vitality & SkillCapability;

interface Shield {
    readonly next: number;
    readonly shield: Ref<Effect<BarrierState, units.Unit & Vitality>> | null;
}

function shieldController(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): Definition<Shield, Host> {
    const definition = barrier(0, false, -1000);

    return {
        id: "varkis/shield-controller",
        group: null,
        initialize: (battle) => ({ next: battle.tick + TICKS_PER_SECOND, shield: null }),
        onInstall(battle, self) {
            const installed = install(battle, self.ref.host, definition, {
                source: self.ref.host,
                scopes: [ref(self)],
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            });
            battle = installed.state;
            const child =
                installed.value === null ? undefined : get(battle, installed.value, definition);
            if (child === undefined) {
                return battle;
            }

            const shield = ref(child);
            battle = setState(battle, ref(self), { ...self.state, shield });

            return units.update(
                battle,
                self.ref.host,
                units.setHook(healing.targetApplied, {
                    id: `@effect/${self.id}/overflow`,
                    priority: -1000,
                    invoke(state, { application }) {
                        const controller = ref(self).get(state);
                        const owner = self.ref.host.get(state);
                        const pool = shield.get(state);
                        if (
                            controller?.lifecycle !== "ACTIVE" ||
                            owner === undefined ||
                            owner.skill.activation?.lifecycle !== "ACTIVE" ||
                            pool === undefined ||
                            application.overflow <= 0
                        ) {
                            return { state, value: undefined };
                        }

                        const max =
                            resolveMaxHp(owner.definition.vitality, owner.vitality) *
                            skill.shieldRatio;

                        return {
                            state: setBarrierAmount(
                                state,
                                shield,
                                Math.min(max, pool.state.amount + application.overflow),
                            ),
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const owner = self.ref.host.get(battle);
            const shield = self.state.shield;
            const pool = shield?.get(battle);
            battle = setState(battle, ref(self), {
                ...self.state,
                next: battle.tick + TICKS_PER_SECOND,
            });

            return owner?.skill.activation === null && shield !== null && pool !== undefined
                ? setBarrierAmount(battle, shield, Math.max(0, pool.state.amount - skill.decay))
                : battle;
        },
        onEnd: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.removeHook(healing.targetApplied, `@effect/${self.id}/overflow`),
            ),
    };
}

export function createHooks(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const shield = shieldController(skill);

    return Hooks.empty().set(units.entered, {
        id: "varkis/shield",
        priority: 0,
        invoke(battle, unit) {
            if (!hasVitality(unit) || !hasSkill(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);

            return {
                state: install(battle, host, shield, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}

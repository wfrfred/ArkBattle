import * as hp from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, ref, type Definition } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    all,
    removing,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { contactAura } from "../../../../common/aura.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createAttack } from "../attack.js";
import { normalTiming } from "./attack.js";
import type { Highmore } from "./unit.js";
import type { Parameters } from "./parameters.js";

function deathHealing(ratio: number): Definition<object, Unit> {
    const id = "highmore/s2-death-heal";

    return {
        id,
        group: { type: "DEFAULT", id, priority: 0 },
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(removing, {
                    id: `@effect/${self.id}/death-heal`,
                    priority: 0,
                    invoke(battle, departure) {
                        const source = self.source?.get(battle);
                        if (
                            departure.reason !== "DEATH" ||
                            ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                            source?.lifecycle !== "ACTIVE" ||
                            !hasVitality(source)
                        ) {
                            return { state: battle, value: undefined };
                        }

                        const host = ref(source);
                        const request: hp.Request = {
                            source: host,
                            target: host,
                            parameters: {
                                power:
                                    resolveMaxHp(source.definition.vitality, source.vitality) *
                                    ratio,
                                multiplier: 1,
                            },
                        };

                        return {
                            state: hp.applyHealing(
                                request,
                                hp.calculateHealing(battle, request, null),
                                null,
                            ).state,
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/death-heal`)),
    };
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: { readonly id: string },
) {
    const attack = createAttack<Highmore>("highmore/s2-attack", {
        ...normalTiming,
        triggers: [{ type: "RELEASE", offsetTicks: 10 }],
    });
    const opening = startup.create("highmore/s2-startup", 10);
    const evade = dodge(skill.dodge, ["PHYSICAL"]);
    const aura = contactAura(
        "highmore/s2-aura",
        deathHealing(skill.healRatio),
        (battle, source: Highmore) =>
            all(battle)
                .filter(targeting.damage(source, () => true)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(source.range.tiles, source.occupancy.direction),
                    ),
                ),
        (_battle, _source, target): target is Unit => hasVitality(target),
    );
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, bonus), host, attack);
                const initial = {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" as const },
                    enabled: true,
                };
                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = install(battle, host, evade, initial).state;

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                return install(battle, host, aura, initial).state;
            },
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    normal,
                ),
        },
    } satisfies SkillDefinition<object, object, Highmore>;

    return { attack, opening, skill: definition };
}

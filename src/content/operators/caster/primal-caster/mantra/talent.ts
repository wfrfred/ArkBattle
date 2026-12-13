import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    paralysisRetention,
    paralysisTriggered,
    sleepTargetRestriction,
} from "../../../../../core/effects/abnormal/index.js";
import { invisibleRestriction } from "../../../../../core/effects/visibility.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasSkill, type SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & Vitality;

function listener(scale: number): effects.Definition<object, Recipient> {
    return {
        id: "mantra/resonance",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(paralysisTriggered, {
                    id: `@effect/${self.id}/resonance`,
                    priority: 0,
                    invoke(current) {
                        const source = self.source?.get(current);
                        if (source?.lifecycle !== "ACTIVE" || !hasOffense(source)) {
                            return { state: current, value: undefined };
                        }

                        const request = damage.createRequest({
                            source: ref(source),
                            target: self.ref.host,
                            attackHit: null,
                            attackType: "BUFF",
                            applyWay: "NONE",
                            parameters: {
                                type: "ELEMENTAL",
                                attack: {
                                    power: resolveAttack(current, source),
                                    multiplier: scale,
                                },
                            },
                        });

                        return { state: damage.deal(current, request).state, value: undefined };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(paralysisTriggered, `@effect/${self.id}/resonance`),
            ),
    };
}

export function resonance(talent: Parameters["resonance"], s3: boolean): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const child = effects.composeEffect(listener(talent.scale), [
        paralysisRetention(talent.retention),
    ]);
    const intervalTicks = secondsToTicks(0.5);
    const aura = contactAura(
        "mantra/resonance-aura",
        child,
        (battle, source: Unit & Sided & SkillCapability) => {
            const expanded = s3 && source.skill.activation?.lifecycle === "ACTIVE";

            return all(battle)
                .filter(
                    targeting.damage(
                        source,
                        (r) =>
                            expanded &&
                            (r === invisibleRestriction || r === sleepTargetRestriction),
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]));
        },
        (_battle, _source, target): target is Recipient => hasVitality(target),
        { intervalTicks, firstDelayTicks: intervalTicks },
    );

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, unit) {
            if (!hasSide(unit) || !hasSkill(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);
            const installed = effects.install(battle, host, aura, {
                source: host,
                scopes: [],
                resistable: false,
                durable: false,
                enabled: true,
                expiration: { type: "INFINITE" },
            });

            return { state: installed.state, value: undefined };
        },
    });
}

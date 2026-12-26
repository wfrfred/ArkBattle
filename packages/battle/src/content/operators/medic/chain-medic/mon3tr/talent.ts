import type { State } from "../../../../../core/battle/index.js";
import type { OutputHook } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";
import { ownsReconstruction } from "./summons/identity.js";

export function aura({ attack, range }: Parameters["reconstruction"]) {
    const id = "mon3tr/self-repair";
    const child: effects.Definition<object, Unit & offense.Offense> = {
        id,
        group: { id, type: "DEFAULT", priority: attack },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ multiplier: attack })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
    const area = fromTiles(range, "RIGHT");

    return contactAura(
        "mon3tr/reconstruction-aura",
        child,
        (battle, source: Unit & Sided) =>
            all(battle).filter(targeting.inRange(source.position, area)),
        (_battle, source, target): target is Unit & offense.Offense =>
            hasSide(target) &&
            source.side.value === target.side.value &&
            offense.hasOffense(target) &&
            living(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );
}

const coordination = "mon3tr/tactical-coordination";

type Recipient = Unit & actions.ActionCapability;

function applySpeed(battle: State, self: effects.Effect<{ readonly amount: number }, Recipient>) {
    return update(
        battle,
        self.ref.host,
        actions.setSpeedContribution({
            id: `@effect/${self.id}/speed`,
            group: { id: coordination, priority: self.state.amount },
            value: [modifier({ addition: self.state.amount })],
        }),
    );
}

function speed(
    id: string,
    amount: number,
): effects.Definition<{ readonly amount: number }, Recipient> {
    return {
        id,
        group: { id, type: "EXTEND", partition: (_battle, source) => source },
        initialize: () => ({ amount }),
        onEnable: applySpeed,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                actions.removeSpeedContribution(`@effect/${self.id}/speed`),
            ),
    };
}

export function tacticalCoordination(
    talent: NonNullable<Parameters["speed"]>,
    scale: number,
): OutputHook {
    const base = speed(coordination, talent.amount);
    const enhanced = speed("mon3tr/overload-coordination", talent.amount * scale);

    return {
        id: coordination,
        priority: 0,
        invoke(battle, { request: { source, target } }, value) {
            const caster = source?.get(battle);
            if (!source || !caster || !hasSkill(caster)) {
                return { state: battle, value };
            }

            const boosted = scale !== 1 && caster.skill.activation?.lifecycle === "ACTIVE";
            const amount = talent.amount * (boosted ? scale : 1);

            for (const receiver of new Set([target, source])) {
                const unit = receiver.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || !actions.hasAction(unit)) {
                    continue;
                }

                const definition =
                    boosted && receiver !== source && !ownsReconstruction(caster, unit, battle)
                        ? enhanced
                        : base;
                const installed = effects.install(battle, ref(unit), definition, {
                    source,
                    scopes: [],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: effects.duration(talent.durationTicks),
                });
                battle = installed.state;
                const current = installed.value && effects.get(battle, installed.value, definition);
                if (current && current.state.amount !== amount) {
                    battle = effects.setState(battle, ref(current), { amount });

                    if (current.lifecycle === "ACTIVE") {
                        battle = applySpeed(battle, ref(current).get(battle)!);
                    }
                }
            }

            return { state: battle, value };
        },
    };
}

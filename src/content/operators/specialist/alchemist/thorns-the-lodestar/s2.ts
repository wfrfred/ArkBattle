import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import { TICKS_PER_SECOND, secondsToTicks } from "../../../../../core/tick.js";
import type * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    setContribution,
    removeContribution,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { attachEffects, installContact, launch, type Area } from "../alchemy-unit.js";
import { dotContact } from "../dot.js";
import { createManualThrow } from "../manual-throw.js";
import { regeneration } from "../regeneration.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { extension } from "./talent.js";
import type { Thorns } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function expandingArea(skill: Skill): Area {
    return (origin, destination, age) => {
        const seconds = Math.min(age, skill.movementTicks) / TICKS_PER_SECOND;
        const delta = Vec2.sub(destination, World.toTile(origin));
        const distance = Vec2.length(delta);
        const position =
            distance === 0
                ? destination
                : Vec2.add(destination, Vec2.scale(delta, (seconds * skill.speed) / distance));
        const radius = skill.radius * (1 + seconds * skill.growth);

        return { position, range: [{ type: "CIRCLE", offset: [0, 0], radius }] };
    };
}

function suppression(skill: Skill): Definition<object, Unit & Vitality> {
    return {
        id: "thorns-the-lodestar/suppression",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/suppression`;

            return update(
                battle,
                self.ref.host,
                compose(
                    setContribution("recoverySpeed", {
                        id,
                        group: null,
                        value: [modifier({ finalScaler: skill.speedScale })],
                    }),
                    setContribution("recoveryRatio", {
                        id,
                        group: null,
                        value: [modifier({ finalScaler: skill.ratioScale })],
                    }),
                    setHook(healing.beforeReceive, {
                        id,
                        priority: 0,
                        invoke: (state, _context, input) => ({
                            state,
                            value:
                                input.type === "NORMAL"
                                    ? { ...input, amount: input.amount * skill.healScale }
                                    : input,
                        }),
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/suppression`;

            return update(
                battle,
                self.ref.host,
                compose(
                    removeContribution("recoverySpeed", id),
                    removeContribution("recoveryRatio", id),
                    removeHook(healing.beforeReceive, id),
                ),
            );
        },
    };
}

export function createS2(
    skill: Skill,
    parameters: Parameters,
    normal: Pick<actions.Definition, "id">,
) {
    const debuff = suppression(skill);
    const enemy = attachEffects(
        (battle, field, target) => installContact(battle, field, target, debuff),
        dotContact("thorns-the-lodestar/dot", skill.damageScale, secondsToTicks(1)),
    );
    const ally = attachEffects((battle, field, target) =>
        installContact(
            battle,
            field,
            target,
            regeneration("thorns-the-lodestar/regeneration", field.state.attack * skill.recovery),
        ),
    );
    const toss = launch(
        {
            id: "projectile_chr_thorn2_s2",
            speed: 10,
            durationTicks: skill.durationTicks,
            cacheScale: parameters.cacheScale,
            area: expandingArea(skill),
            layers: ["GROUND"],
            recipients: "BOTH",
        },
        (battle, field, target) =>
            target.get(battle)!.side.value === field.side
                ? ally(battle, field, target)
                : enemy(battle, field, target),
    );

    return createManualThrow<Thorns>(
        skill,
        normal,
        { id: "thorns-the-lodestar/cast-s2", timing: timing(17), faceDestination: true },
        (battle, host, destination, attack) =>
            toss(
                battle,
                host,
                World.toTile(destination),
                attack,
                extension(battle, host.get(battle)!, parameters),
            ),
    );
}

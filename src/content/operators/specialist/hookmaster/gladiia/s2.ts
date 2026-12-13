import type { State } from "../../../../../core/battle/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { chain } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as attack from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { hatred, melee } from "../../../../common/targeting.js";
import { slot } from "../attack.js";
import { createHarpoon } from "../harpoon.js";
import type { Module } from "../traction.js";
import * as volley from "../volley.js";
import { createNormal, timing } from "./attack.js";
import type { S2 } from "./parameters.js";
import type { Gladiia } from "./unit.js";

function blocked(unit: Unit) {
    return blockable.hasBlockable(unit) && unit.blockable.relation !== null ? 1 : 0;
}

export function createS2(skill: S2, module: Module) {
    const normal = createNormal();
    const opening = startup.create("gladiia/s2-startup", 15);
    const mode = attack.createPrepared<object, volley.Volley, Gladiia>({
        ...slot,
        id: "gladiia/s2-attack",
        prepare(battle, host) {
            const source = host.get(battle)!;
            const compare = chain((a: Unit, b: Unit) => blocked(b) - blocked(a), hatred(battle));
            const targets = melee(battle, source, resolveRange(source), skill.targets, compare, [
                "GROUND",
                "AIR",
            ]);

            return {
                state: battle,
                value: { targets, timing: timing(17, 13), hitType: "PHYSICAL", data: volley.empty },
            };
        },
        onStart: attack.faceTarget,
        output: createHarpoon(
            "projectile_chr_glady_s2",
            skill,
            module,
            Math.max(TICKS_PER_SECOND, 20),
        ),
        canFinish: volley.canFinish,
        onEnd: (battle, _host, self) => volley.clear(battle, self),
    });
    const { id, sp, cost } = skill;
    const definition: skills.Definition<object, object, Gladiia> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(skill.range),
                        actions.setIntervalContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: skill.interval })],
                        }),
                    ),
                );

                return skills.ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? attack.resetAttack(battle, host, mode)
                    : battle;
            },
            onEnd(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(host.get(battle)!.definition.range.tiles),
                        actions.removeIntervalContribution(id),
                    ),
                );

                return attack.resetAttack(battle, host, normal);
            },
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, opening, mode],
            select: (battle: State, self: Gladiia) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? mode.id : normal.id],
            }),
        },
    };
}

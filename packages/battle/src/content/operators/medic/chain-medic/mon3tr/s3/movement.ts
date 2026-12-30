import {
    canRedeploy,
    redeploy,
    restoreHp,
} from "../../../../../../core/battle/deployment/index.js";
import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { undead } from "../../../../../../core/effects/protection/index.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import type { Placement } from "../../../../../../core/placement.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import type {
    BeforeRedeployHook,
    PlacementRestriction,
} from "../../../../../../core/unit/capability/deployable/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import {
    add,
    entered,
    remove,
    removing,
    setHook,
    update,
    type Unit,
    type EnteredHook,
} from "../../../../../../core/unit/index.js";
import { keepPlatform } from "../../../../../common/effects/platform.js";
import { normal } from "../../../../../terrain/condition.js";
import { inheritOwnership } from "../../../../common/summon-owner.js";
import { operatorPlacement } from "../../../../common/unit.js";
import type { Parameters } from "../parameters.js";
import { checkRange, current } from "../summons/card.js";
import { initializeMarker } from "../summons/unit.js";
import type { Mon3tr } from "../unit.js";
import { assaultResumed, returnedHome } from "./event.js";

interface Journey {
    readonly origin: TilePosition;
    readonly marker: Ref<Unit & Occupancy> | null;
}

export interface Meltdown {
    readonly landing: TilePosition | null;
    readonly journey: Journey | null;
    readonly lethalRatio: number | null;
}

export interface Mode {
    readonly returning: { readonly journey: Journey; readonly ratio: number } | null;
}

export function meltdown(skill: skills.Skill) {
    return skill as skills.Skill<Mode, Meltdown>;
}

export function isAssaulting(skill: skills.Skill) {
    const { activation } = meltdown(skill);

    return activation?.lifecycle === "ACTIVE" && activation.state.journey != null;
}

export function placement(position: Placement): PlacementRestriction {
    const ordinary = operatorPlacement(position);

    return {
        allows(field, context) {
            const {
                redeployment,
                destination: { tile },
            } = context;
            if (redeployment?.kind !== "SELF") {
                return ordinary.allows(field, context);
            }

            const { previous } = redeployment;
            if (!hasMeltdown(previous)) {
                return false;
            }

            const {
                state: { returning },
                activation,
            } = meltdown(previous.skill);
            const site = get(field.map, tile)!.state;
            if (returning) {
                return (
                    Vec2.equal(tile, returning.journey.origin) &&
                    (site.placement === "RANGED" || site.placement === "ALL")
                );
            }

            return (
                activation?.lifecycle === "ACTIVE" &&
                activation.state.landing !== null &&
                Vec2.equal(tile, activation.state.landing) &&
                (site.siteCondition === null || site.siteCondition === normal)
            );
        },
    };
}

function dismiss(battle: State, marker: Journey["marker"]) {
    return marker?.get(battle)?.lifecycle === "ACTIVE"
        ? keepPlatform(battle, marker, (battle) => remove(battle, marker, { reason: "SCRIPT" }))
        : battle;
}

export function mark(
    battle: State,
    host: Ref<Mon3tr>,
    active: skills.Activation<Meltdown>,
    token: Parameters["reconstruction"],
) {
    const { origin } = active.state.journey!;
    const unit = host.get(battle)!;
    if (Vec2.equal(unit.occupancy.tile, origin)) {
        return battle;
    }

    const created = initializeMarker(battle, origin, token);
    if (!created.value) {
        return created.state;
    }

    const marker = ref(created.value);
    battle = skills.setActivationState(created.state, ref(active), {
        ...active.state,
        journey: { origin, marker },
    });
    battle = update(
        battle,
        host,
        setHook(removing, {
            id: "mon3tr/dismiss-marker",
            priority: 0,
            invoke: (battle) => ({ state: dismiss(battle, marker), value: undefined }),
        }),
    );

    return add(battle, inheritOwnership(created.value, unit));
}

function move(battle: State, host: Ref<Mon3tr>, destination: TilePosition) {
    return keepPlatform(battle, host, (battle) => {
        const token = current(battle, host);
        const moved = redeploy(battle, host, destination, null, "SELF");
        if (!moved.value && token && !host.get(moved.state)) {
            return remove(moved.state, token, { reason: "SCRIPT" });
        }

        return moved.state;
    });
}

export function outbound(
    battle: State,
    host: Ref<Mon3tr>,
    activation: Ref<skills.Activation<Meltdown>>,
    landing: TilePosition,
) {
    const unit = host.get(battle);
    const active = activation.get(battle);
    if (
        unit?.lifecycle !== "ACTIVE" ||
        active?.lifecycle !== "ACTIVE" ||
        active.duration.type !== "TIME" ||
        active.duration.endsAtTick <= battle.tick
    ) {
        return battle;
    }

    battle = skills.setActivationState(battle, activation, { ...active.state, landing });

    if (!canRedeploy(battle, host, landing, null, "SELF")) {
        return skills.cancel(battle, activation, "REDEPLOY_FAILED");
    }

    battle = move(battle, host, landing);

    return activation.get(battle)?.lifecycle === "ACTIVE"
        ? skills.cancel(battle, activation, "REDEPLOY_FAILED")
        : battle;
}

export function returnHome(battle: State, host: Ref<Mon3tr>) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const returning = meltdown(source.skill).state.returning;
    if (!returning) {
        return battle;
    }

    const { origin, marker } = returning.journey;
    const valid =
        Vec2.equal(source.occupancy.tile, origin) ||
        (marker?.get(battle)?.lifecycle === "ACTIVE" &&
            at(battle.battlefield, origin)?.occupant === marker);
    battle = dismiss(battle, marker);
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    if (valid && canRedeploy(battle, host, origin, null, "SELF")) {
        battle = move(battle, host, origin);
    }

    return host.get(battle)?.lifecycle === "ACTIVE"
        ? remove(battle, host, { reason: "DEATH", killer: null })
        : battle;
}

function hasMeltdown(self: Unit): self is Mon3tr {
    return skills.hasSkill(self) && self.skill.definition.id === "skchr_monstr_3";
}

const protect: EnteredHook = {
    id: "mon3tr/return-protection",
    priority: 1,
    invoke(battle, self) {
        if (hasMeltdown(self)) {
            const host = ref(self);
            battle = effects.install(battle, host, undead, {
                source: host,
                scopes: [],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + TICKS_PER_SECOND },
            }).state;
        }

        return { state: battle, value: undefined };
    },
};

const returned: EnteredHook = {
    id: "mon3tr/returned",
    priority: -1,
    invoke(battle, self) {
        const current = ref(self).get(battle);
        if (current?.lifecycle === "ACTIVE" && hasMeltdown(current)) {
            const host = ref(current);
            battle = emitContentEvent(battle, returnedHome, { host });
            battle = checkRange(battle, host);
        }

        return { state: battle, value: undefined };
    },
};

const assaultPlacement: EnteredHook = {
    id: "mon3tr/assault-placement",
    priority: 1,
    invoke(battle, self) {
        if (hasMeltdown(self)) {
            battle = update(battle, ref(self), (unit) => ({
                next: { ...unit, deployable: { ...unit.deployable, additionalPlacement: "ALL" } },
                settlements: [],
            }));
        }

        return { state: battle, value: undefined };
    },
};

function resumeAssault(resume: skills.ActivationResume<Meltdown>): EnteredHook {
    return {
        id: "mon3tr/resume",
        priority: -1,
        invoke(battle, self) {
            if (hasMeltdown(self)) {
                const host = ref(self);
                battle = skills.resume(battle, ref(meltdown(self.skill)), resume).state;
                const restored = host.get(battle);
                if (restored?.lifecycle === "ACTIVE" && isAssaulting(restored.skill)) {
                    battle = emitContentEvent(battle, assaultResumed, { host });
                }
            }

            return { state: battle, value: undefined };
        },
    };
}

export const transfer: BeforeRedeployHook = {
    id: "mon3tr/meltdown",
    priority: 0,
    invoke(battle, { self, kind }, hooks) {
        if (kind !== "SELF" || !hasMeltdown(self)) {
            return { state: battle, value: hooks };
        }

        const {
            state: { returning },
            activation,
        } = meltdown(self.skill);
        if (returning) {
            hooks = hooks
                .set(entered, protect)
                .set(entered, restoreHp(returning.ratio))
                .set(entered, returned);
        } else if (
            activation?.lifecycle === "ACTIVE" &&
            activation.duration.type === "TIME" &&
            activation.duration.endsAtTick > battle.tick
        ) {
            hooks = hooks.set(entered, assaultPlacement).set(
                entered,
                resumeAssault({
                    elapsedTicks: battle.tick - activation.startedAtTick,
                    remainingTicks: activation.duration.endsAtTick - battle.tick,
                    state: {
                        landing: null,
                        journey: { origin: self.occupancy.tile, marker: null },
                        lethalRatio: null,
                    },
                }),
            );
        }

        return { state: battle, value: hooks };
    },
};

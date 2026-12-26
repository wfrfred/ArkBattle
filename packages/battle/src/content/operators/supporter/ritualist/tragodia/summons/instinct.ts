import { cardForUnit, type Deployment } from "../../../../../../core/battle/deployment/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { State } from "../../../../../../core/battle/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { HIGH_COST_THRESHOLD } from "../../../../../../core/battlefield/navigation/map.js";
import * as navigation from "../../../../../../core/battlefield/navigation/query.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import {
    createAttract,
    attractImmunity,
    hasImmunity,
} from "../../../../../../core/effects/abnormal/index.js";
import { World } from "../../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import {
    rank,
    hasSide,
    type Sided,
} from "../../../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { hasRoute } from "../../../../../../core/unit/capability/route/index.js";
import {
    all,
    entered,
    ref,
    remove,
    removing,
    setHook,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { hatred } from "../../../../../common/targeting.js";
import { normal } from "../../../../../terrain/condition.js";
import { requireActiveOwner, summoner } from "../../../../common/summon-owner.js";
import type { S2 } from "../parameters.js";
import type { Tragodia } from "../unit.js";
import { aftershock } from "./aftershock.js";

const elite = rank(["ELITE", "BOSS"]);
const lifetime = secondsToTicks(10);

function nearby(battle: State, source: Unit & Sided, skill: S2) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, fromTiles(skill.token.range, "RIGHT")));
}

interface Lure {
    readonly marks: readonly Ref<effects.Effect<object, Unit>>[];
    readonly boom: number | null;
}

function attract(skill: S2, born: number): effects.Definition<Lure, Unit & Sided> {
    return {
        id: "tragodia/attract",
        group: null,
        initialize: () => ({ marks: [], boom: null }),
        onEnable: scan,
        onTick: (battle, self) => (battle.tick === born ? battle : scan(battle, self)),
    };

    function scan(battle: State, self: effects.Effect<Lure, Unit & Sided>) {
        const host = self.ref.host;
        const token = host.get(battle)!;
        if (self.state.boom !== null) {
            return battle.tick >= self.state.boom
                ? remove(battle, host, { reason: "EXPIRED" })
                : battle;
        }

        let marks = self.state.marks;
        const age = battle.tick - born;
        if (age < lifetime && age % secondsToTicks(0.1) === 0 && marks.length < skill.maxTargets) {
            const tile = World.toTile(token.position);
            const movement = createAttract(tile);
            const compare = hatred(battle);
            const candidates = [...nearby(battle, token, skill).filter(hasRoute)].sort(
                (a, b) => Number(elite(b)) - Number(elite(a)) || compare(a, b),
            );

            for (const candidate of candidates) {
                if (marks.length === skill.maxTargets) {
                    break;
                }

                const target = ref(candidate);
                if (target.get(battle)?.lifecycle !== "ACTIVE") {
                    continue;
                }
                if (
                    marks.some((mark) => mark.host === target) ||
                    hasImmunity(battle, target, attractImmunity)
                ) {
                    continue;
                }

                const { navigation: routes } = battle.battlefield;
                const mode = candidate.locomotion.mode;
                const from = World.toTile(candidate.position);
                const distance = navigation.distance(routes, mode, from, tile);
                if (
                    distance === null ||
                    distance - navigation.effectiveMap(routes, mode).get(from)!.cost >=
                        HIGH_COST_THRESHOLD
                ) {
                    continue;
                }

                const applied = effects.install(battle, target, movement, {
                    source: host,
                    scopes: [effects.ref(self)],
                    enabled: true,
                    durable: false,
                    resistable: true,
                    expiration: effects.duration(lifetime),
                });
                battle = applied.state;

                if (effects.ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
                if (applied.value !== null) {
                    marks = [...marks, applied.value];
                }
            }
        }

        const reached = marks.some((mark) => {
            const target = mark.host.get(battle);

            return (
                mark.get(battle)?.lifecycle === "ACTIVE" &&
                target !== undefined &&
                Vec2.distanceSquared(token.position, target.position) <= 0.4 ** 2
            );
        });
        if (age >= lifetime || reached) {
            return effects.setState(battle, effects.ref(self), {
                marks,
                // The 43F attack event exceeds the fixed 0.2 s Boom budget.
                boom: battle.tick + secondsToTicks(0.2),
            });
        }

        return marks.length === self.state.marks.length
            ? battle
            : effects.setState(battle, effects.ref(self), { marks, boom: null });
    }
}

function create(skill: S2) {
    const { attributes, position, id, groupTags } = skill.token;
    const hooks = Hooks.empty().set(entered, {
        id: "tragodia/instinct",
        priority: 0,
        invoke(battle, unit) {
            if (!hasSide(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);
            const caster = summoner(battle, unit)?.get(battle);
            if (!caster || !hasOffense(caster)) {
                return { state: remove(battle, host, { reason: "EXPIRED" }), value: undefined };
            }

            const owner = ref(caster);
            const cached = resolveAttack(battle, caster);
            battle = update(
                battle,
                host,
                setHook(removing, {
                    id: "tragodia/detonate",
                    priority: 0,
                    invoke(state) {
                        const token = host.get(state)!;
                        const source = owner.get(state);
                        const power = source === undefined ? cached : resolveAttack(state, source);
                        const targets = [...nearby(state, token, skill).map(ref)];
                        const card = cardForUnit(state, host)?.get(state);
                        if (card && source?.lifecycle === "ACTIVE") {
                            state = replace(state, cards.supply.recharge(card, 1));
                        }

                        return {
                            state: aftershock(state, owner, targets, skill, power),
                            value: undefined,
                        };
                    },
                }),
            );

            return {
                state: effects.install(battle, host, attract(skill, battle.tick), {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    durable: true,
                    resistable: false,
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });

    return {
        id,
        hooks,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        layer: { type: "GROUND" },
        targetable: capabilities.targetable("DEVICE", "CREATION_ORDER", attributes.taunt),
        occupancy: { slot: "OCCUPANT" },
        hitbox: { shape: { type: "CIRCLE", radius: 0.25, offset: [0, 0] } },
        range: { tiles: skill.token.range },
        deployable: { placement: position, refund: null, retreatRestrictions: [] },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
    } as const;
}

export function supply(
    battle: State,
    deployment: Ref<Deployment>,
    owner: Ref<Tragodia>,
    skill: S2,
) {
    const { attributes, position } = skill.token;
    const definition: cards.Definition<object, "DEFAULT"> = {
        policy: "DEFAULT",
        slot: 0,
        dp: { parameters: cards.dp.create({ cost: attributes.cost }) },
        supply: {
            stock: 1,
            consumption: 1,
            stockLimit: 1,
            activeLimit: 1,
            cooldown: secondsToTicks(attributes.redeployTime),
        },
        selectionRestrictions: [requireActiveOwner],
        deployment: cards.standardDeployment,
        acceptsUnitPlacement(state, request) {
            const tile = get(state.battlefield.map, request.tilePosition)?.state;

            return (
                request.direction === null &&
                tile?.elevation === "LOWLAND" &&
                (tile.placement === position || tile.placement === "ALL") &&
                (tile.siteCondition === null || tile.siteCondition === normal)
            );
        },
        hooks: Hooks.empty(),
        initialize: (state) => ({ state, value: {} }),
    };

    return cards.initialize(
        battle,
        deployment,
        { definition, unitDefinition: create(skill) },
        { type: "UNIT", reference: owner },
    );
}

export function withdraw(battle: State, card: Ref<cards.Card>) {
    for (const token of card.get(battle)!.units) {
        battle = remove(battle, token, { reason: "EXPIRED" });
    }

    const current = card.get(battle)!;

    return replace(battle, cards.supply.consume(current, current.supply.stock));
}

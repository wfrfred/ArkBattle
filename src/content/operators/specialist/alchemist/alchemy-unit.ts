import type { Result, State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import {
    install,
    remove,
    type Definition,
    type Effect,
    type HostRef,
} from "../../../../core/effect/index.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { towards } from "../../../common/projectiles/motion.js";

type Recipient = Unit & Vitality & Sided;

interface CommonState {
    readonly source: Ref<Unit & Sided>;
    readonly selectionSource: Unit & Sided;
    readonly destination: WorldPosition;
    readonly attack: number;
}

type State = CommonState &
    ({ readonly phase: "FLIGHT"; readonly elapsedTicks: number } | FieldState);

interface FieldState {
    readonly phase: "FIELD";
    readonly expires: number;
    readonly contacts: ReadonlyMap<Ref<Unit>, readonly Ref<Effect>[]>;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export type AlchemyUnit = projectiles.Projectile<State> & Capabilities;

export interface Parameters {
    readonly id: string;
    readonly speed: number;
    readonly radius: number;
    readonly durationTicks: number;
    readonly affectsAllies: boolean;
}

type Attach = (
    battle: BattleState,
    field: AlchemyUnit,
    target: Ref<Recipient>,
) => Result<readonly Ref<Effect>[]>;

export type ContactEffect = (
    battle: BattleState,
    field: AlchemyUnit,
    target: Ref<Recipient>,
) => Result<Ref<Effect> | null>;

export function installContact<S extends object, H extends Unit>(
    battle: BattleState,
    field: AlchemyUnit,
    target: HostRef<H>,
    definition: Definition<S, H>,
): Result<Ref<Effect> | null> {
    return install(battle, target, definition, {
        source: field.state.source,
        scopes: [ref(field)],
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
        enabled: true,
    });
}

export function attachEffects(...programs: readonly ContactEffect[]): Attach {
    return (battle, field, target) => {
        const effects: Ref<Effect>[] = [];

        for (const program of programs) {
            const installed = program(battle, field, target);
            battle = installed.state;

            if (installed.value !== null) {
                effects.push(installed.value);
            }
        }

        return { state: battle, value: effects };
    };
}

export function launch(parameters: Parameters, attach: Attach) {
    const { radius, durationTicks, affectsAllies } = parameters;
    const speed = perSecondToPerTick(parameters.speed);

    function contact(battle: BattleState, self: AlchemyUnit, field: FieldState): BattleState {
        const identity = ref(self);
        const source = self.state.source.get(battle) ?? self.state.selectionSource;
        const candidates = all(battle)
            .filter(living)
            .filter(isPresent)
            .filter(hasSide)
            .filter(
                (unit) =>
                    unit.side.value !== "NEUTRAL" &&
                    (affectsAllies || unit.side.value !== self.side),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND"]))
            .filter(targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
            .filter(allowsRestrictions(battle, source))
            .map(ref);
        const wanted = new Set<Ref<Unit>>(candidates);

        const contacts = new Map(field.contacts);

        for (const [target, effects] of field.contacts) {
            if (!wanted.has(target)) {
                contacts.delete(target);

                for (const effect of effects) {
                    battle = remove(battle, effect, "CONTACT_ENDED");
                }
            }
        }

        const current = identity.get(battle);
        if (current?.lifecycle !== "ACTIVE" || current.state.phase !== "FIELD") {
            return battle;
        }

        battle = projectiles.update(battle, identity, { state: { ...current.state, contacts } });

        for (const target of candidates) {
            const field = identity.get(battle);
            if (field?.lifecycle !== "ACTIVE" || field.state.phase !== "FIELD") {
                break;
            }
            if (field.state.contacts.has(target) || target.get(battle)?.lifecycle !== "ACTIVE") {
                continue;
            }

            const attached = attach(battle, field, target);
            battle = attached.state;
            const latest = identity.get(battle);
            if (latest?.lifecycle !== "ACTIVE" || latest.state.phase !== "FIELD") {
                break;
            }

            battle = projectiles.update(battle, identity, {
                state: {
                    ...latest.state,
                    contacts: new Map(latest.state.contacts).set(target, attached.value),
                },
            });
        }

        return battle;
    }

    type Definition = projectiles.Definition<State, Capabilities> & {
        readonly alchemyUnit: true;
        readonly eliminatable: true;
    };

    const definition: Definition = {
        id: parameters.id,
        alchemyUnit: true,
        eliminatable: true,
        onTick(battle, self) {
            const identity = ref(self);
            if (self.state.phase === "FIELD") {
                return battle.tick >= self.state.expires
                    ? projectiles.remove(battle, identity, "EXPIRED")
                    : contact(battle, self, self.state);
            }

            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            if (elapsedTicks >= secondsToTicks(100)) {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            const { position, reached } = towards(
                self.position,
                self.state.destination,
                speed,
                delta,
                0.1,
            );
            if (!reached) {
                return projectiles.update(battle, identity, {
                    position,
                    state: { ...self.state, elapsedTicks },
                });
            }

            const field: FieldState = {
                phase: "FIELD",
                expires: battle.tick + durationTicks,
                contacts: new Map(),
            };
            const { source, selectionSource, destination, attack } = self.state;
            battle = projectiles.update(battle, identity, {
                position: destination,
                state: { source, selectionSource, destination, attack, ...field },
            });

            return contact(battle, identity.get(battle)!, field);
        },
    };

    return (
        battle: BattleState,
        source: Ref<Unit & Sided>,
        destination: WorldPosition,
        attack: number,
    ): Result<Ref<AlchemyUnit> | null> => {
        const host = source.get(battle);
        if (host?.lifecycle !== "ACTIVE") {
            return { state: battle, value: null };
        }

        const initialized = projectiles.initialize<State, Capabilities, Definition>(battle, {
            definition,
            side: host.side.value,
            position: host.position,
            move: { contributions: [] },
            state: {
                source,
                selectionSource: host,
                destination,
                attack,
                phase: "FLIGHT",
                elapsedTicks: 0,
            },
        });

        return {
            state: projectiles.add(initialized.state, initialized.value),
            value: ref(initialized.value),
        };
    };
}

export function exists(battle: BattleState, source: Sided): boolean {
    return projectiles
        .all(battle)
        .some(
            (projectile) =>
                projectile.lifecycle === "ACTIVE" &&
                projectile.side === source.side.value &&
                "alchemyUnit" in projectile.definition &&
                projectile.definition.alchemyUnit === true,
        );
}

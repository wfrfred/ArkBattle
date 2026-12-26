import {
    initialCard,
    type InitialCard,
    type InitialDeploymentEffect,
} from "../../core/battle/index.js";
import type { Tables } from "../../data/tables.js";
import type { Configuration, SkillSelection } from "./common/parameters/configuration.js";

export type OperatorConfiguration = Configuration & SkillSelection;

export interface ResolvedOperator {
    readonly card: InitialCard;
    readonly effects: readonly InitialDeploymentEffect[];
}

export type OperatorResolver = (
    id: string,
    configuration: OperatorConfiguration,
) => ResolvedOperator;

export type OperatorFactory = (
    configuration: OperatorConfiguration,
    tables: Tables,
) => ResolvedOperator;

export interface Parameters<P> {
    readonly operatorId: string;
    readonly resolve: (configuration: OperatorConfiguration, tables: Tables) => P;
}

export interface Construction<P> {
    readonly create: (parameters: P) => InitialCard["unitDefinition"];
    readonly createCard: (parameters: P) => InitialCard["definition"];
    readonly createRosterEffects?: (parameters: P) => readonly InitialDeploymentEffect[];
}

export function createOperatorFactory<P>(
    parameters: Parameters<P>,
    unit: Construction<NoInfer<P>>,
): OperatorFactory {
    return (configuration, tables) => {
        const resolved = parameters.resolve(configuration, tables);

        return {
            card: initialCard({
                definition: unit.createCard(resolved),
                unitDefinition: unit.create(resolved),
            }),
            effects: unit.createRosterEffects?.(resolved) ?? [],
        };
    };
}

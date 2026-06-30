/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
import { IChatModelInformation } from '../../../platform/endpoint/common/endpointProvider';
import { ILogService } from '../../../platform/log/common/logService';
import { IFetcherService } from '../../../platform/networking/common/fetcherService';
import { IExperimentationService } from '../../../platform/telemetry/common/nullExperimentationService';
import { IConfigurationService } from '../../../platform/configuration/common/configurationService';
import { IInstantiationService } from '../../../util/vs/platform/instantiation/common/instantiation';
import { BYOKKnownModels, BYOKModelCapabilities } from '../common/byokProvider';
import { OpenAIEndpoint } from '../node/openAIEndpoint';
import { AbstractOpenAICompatibleLMProvider, LanguageModelChatConfiguration, OpenAICompatibleLanguageModelChatInformation } from './abstractLanguageModelChatProvider';
import { IBYOKStorageService } from './byokStorageService';

interface LMStudioModelData {
	id: string;
	name?: string;
	context_window?: number;
	max_output_tokens?: number;
	input_modalities?: string[];
	output_modalities?: string[];
}

export interface LMStudioConfig extends LanguageModelChatConfiguration {
	url: string;
}

export class LMStudioLMProvider extends AbstractOpenAICompatibleLMProvider<LMStudioConfig> {
	public static readonly providerName = 'LM Studio';
	public static readonly providerId = 'lmstudio';

	constructor(
		byokStorageService: IBYOKStorageService,
		@IFetcherService fetcherService: IFetcherService,
		@ILogService logService: ILogService,
		@IInstantiationService instantiationService: IInstantiationService,
		@IConfigurationService configurationService: IConfigurationService,
		@IExperimentationService expService: IExperimentationService
	) {
		super(
			LMStudioLMProvider.providerId,
			LMStudioLMProvider.providerName,
			undefined,
			byokStorageService,
			fetcherService,
			logService,
			instantiationService,
			configurationService,
			expService
		);
	}

	protected override getModelsBaseUrl(configuration: LMStudioConfig | undefined): string | undefined {
		return configuration?.url;
	}

	protected override getModelsDiscoveryUrl(modelsBaseUrl: string): string {
		return `${this.getServerRootUrl(modelsBaseUrl)}/api/v1/models`;
	}

	protected override resolveModelCapabilities(modelData: unknown): BYOKModelCapabilities | undefined {
		const lmStudioModelData = modelData as LMStudioModelData;
		if (!lmStudioModelData?.id) {
			return undefined;
		}

		const maxOutputTokens = lmStudioModelData.max_output_tokens ?? 8192;
		const contextWindow = lmStudioModelData.context_window;
		const maxInputTokens = contextWindow !== undefined ? Math.max(contextWindow - maxOutputTokens, 0) : 100000;

		return {
			name: lmStudioModelData.name ?? lmStudioModelData.id,
			maxInputTokens,
			maxOutputTokens,
			toolCalling: false,
			vision: (lmStudioModelData.input_modalities?.includes('image') ?? false) || (lmStudioModelData.output_modalities?.includes('image') ?? false),
		};
	}

	protected override async createOpenAIEndPoint(model: OpenAICompatibleLanguageModelChatInformation<LMStudioConfig>): Promise<OpenAIEndpoint> {
		const modelInfo = this.getModelInfo(model.id, model.url);
		const url = `${this.getServerRootUrl(model.url)}/api/v1/chat/completions`;
		return this._instantiationService.createInstance(OpenAIEndpoint, modelInfo, model.configuration?.apiKey ?? '', url);
	}

	private getServerRootUrl(url: string): string {
		return url.replace(/\/api\/v1$/i, '').replace(/\/$/, '');
	}
}

import { baseApi } from '../../shared/api/baseApi';
import type {
  GenerateListingDraftRequest,
  GenerateListingDraftResponse,
} from './aiTypes';

export const aiApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    generateListingDraft: builder.mutation<
      GenerateListingDraftResponse,
      GenerateListingDraftRequest
    >({
      query: (body) => ({
        url: '/ai/listing-draft',
        method: 'POST',
        body,
      }),
    }),
  }),
});

export const { useGenerateListingDraftMutation } = aiApi;
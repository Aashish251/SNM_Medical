import { createContext, use } from "react";
import { baseApi } from "@shared/api/baseApi";
import { defaultContent, type EditorState, type ProfileQuotes, type WebsiteContent } from "./model";

const root = "/api/website-content";
const api = baseApi.injectEndpoints({
  endpoints: (build) => ({
    publishedWebsite: build.query<{ content: WebsiteContent | null }, void>({
      query: () => root, providesTags: ["WebsiteContent"],
    }),
    websiteEditor: build.query<EditorState, void>({
      query: () => root + "/admin", keepUnusedDataFor: 0,
    }),
    publishedProfileQuotes: build.query<{ profileQuotes: ProfileQuotes | null }, void>({
      query: () => root + "/admin/profile-quotes", providesTags: ["WebsiteContent"], keepUnusedDataFor: 0,
    }),
    changeWebsite: build.mutation<EditorState, {
      action: "draft" | "publish" | "restore"; revision: number; content?: WebsiteContent;
    }>({
      query: ({ action, ...body }) => ({ url: root + "/admin/" + action, method: action === "draft" ? "PUT" : "POST", body }),
      invalidatesTags: (_result, error, { action }) => !error && action !== "draft" ? ["WebsiteContent"] : [],
    }),
    uploadWebsiteImage: build.mutation<{ image: string }, File>({
      query: (file) => {
        const body = new FormData();
        body.append("image", file);
        return { url: root + "/admin/images", method: "POST", headers: { "x-is-form-data": "true" }, body };
      },
    }),
  }),
});
export const { usePublishedWebsiteQuery, usePublishedProfileQuotesQuery, useWebsiteEditorQuery, useChangeWebsiteMutation, useUploadWebsiteImageMutation } = api;
export const WebsitePreviewContext = createContext<WebsiteContent | null>(null);

export function useWebsiteContent() {
  const preview = use(WebsitePreviewContext);
  const { data } = api.usePublishedWebsiteQuery(undefined, {
    skip: preview !== null, refetchOnMountOrArgChange: 30, pollingInterval: 60_000,
  });
  return preview ?? data?.content ?? defaultContent;
}

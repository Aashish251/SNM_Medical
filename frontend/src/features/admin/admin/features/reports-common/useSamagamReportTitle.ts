import { usePublishedWebsiteQuery } from "@entities/website-content/api";
import { activeSamagam } from "@entities/website-content/model";

export function useSamagamReportTitle(skip = false) {
  const { data, isError } = usePublishedWebsiteQuery(undefined, { skip, refetchOnMountOrArgChange: 30, pollingInterval: 60_000 });
  const title = data?.content ? activeSamagam(data.content)?.title ?? "" : "";
  const ready = data !== undefined;
  const notice = ready ? "No current Samagam title is published." :
    isError ? "The Samagam title is unavailable. Refresh to retry." : "Loading Samagam title…";
  return { title, ready, notice };
}

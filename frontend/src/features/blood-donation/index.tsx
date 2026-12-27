import { useMemo } from "react";
import { useWebsiteContent } from "@entities/website-content/api";
import { activeSamagam } from "@entities/website-content/model";
import { CampListingWidget } from "@widgets/camp-listing";
import { usePublishedCamps } from "@entities/camp";
import { BLOOD_DONATION_LISTING_CONFIG } from "./listingConfig";

export default function BloodDonationPage() {
  const samagam = activeSamagam(useWebsiteContent());
  const camps = usePublishedCamps("blood-donation");
  const config = useMemo(
    () => ({ ...BLOOD_DONATION_LISTING_CONFIG, camps }),
    [camps]
  );

  return <CampListingWidget config={config} samagam={samagam?.bloodDonation ? samagam : undefined} />;
}

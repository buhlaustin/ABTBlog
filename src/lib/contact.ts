import { profile } from "@/lib/profile";

/** Public contact details shown on /contact/ and in the footer. */
export const contactDetails = {
  email: profile.email,
  phoneDisplay: "865.441.5476",
  phoneTel: "+18654415476",
  locationLine: "Knoxville, TN · Remote US",
} as const;

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  DEFAULT_SITE_CONTENT,
  mergeSiteContent,
  type SiteContent,
} from "@/lib/site-content";

const CONTENT_KEY = "site_content_json";

export const getSiteContentFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteContent> => {
    const { getSetting } = await import("@/server/db.server");
    const raw = getSetting(CONTENT_KEY, "");
    if (!raw) return DEFAULT_SITE_CONTENT;
    try {
      const parsed = JSON.parse(raw) as Partial<SiteContent>;
      return mergeSiteContent(parsed);
    } catch {
      return DEFAULT_SITE_CONTENT;
    }
  },
);

export const adminSaveSiteContentFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ content: z.unknown() }))
  .handler(async ({ data }): Promise<SiteContent> => {
    const { setSettings } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");

    requireAdminUser();
    const merged = mergeSiteContent(data.content as Partial<SiteContent>);
    setSettings({ [CONTENT_KEY]: JSON.stringify(merged) });
    return merged;
  });

export const adminResetSiteContentFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<SiteContent> => {
    const { setSettings } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");

    requireAdminUser();
    setSettings({ [CONTENT_KEY]: JSON.stringify(DEFAULT_SITE_CONTENT) });
    return DEFAULT_SITE_CONTENT;
  },
);

export const adminListImagesFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { requireAdminUser } = await import("@/server/auth.server");
    const { listAvailableImages } = await import("@/server/uploads.server");

    requireAdminUser();
    return listAvailableImages();
  },
);

export const adminUploadImageFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      filename: z.string().min(1),
      dataUrl: z.string().min(20),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdminUser } = await import("@/server/auth.server");
    const { saveUploadedImage } = await import("@/server/uploads.server");

    requireAdminUser();
    return saveUploadedImage(data);
  });

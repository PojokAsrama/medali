import type { MetadataRoute } from "next";

/** The paper behind the logo, as `--logo-backing` names it for screens. */
const LOGO_BACKING = "#fbf6ea";

/**
 * What a phone reads to put MEDALI on its home screen. The service
 * worker, `public/sw.js`, only shows notifications: no page or record is
 * kept on the phone.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MEDALI",
    short_name: "MEDALI",
    lang: "id",
    start_url: "/",
    display: "standalone",
    background_color: LOGO_BACKING,
    icons: [192, 512].flatMap((size) =>
      (["any", "maskable"] as const).map((purpose) => ({
        src: `/icons/medali-${size}.png`,
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose,
      })),
    ),
  };
}

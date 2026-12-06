import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MatchPlay",
    short_name: "MatchPlay",
    description: "Find your game. Skill-based matchmaking and court booking in Karachi.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6f9",
    theme_color: "#1b55b8",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}

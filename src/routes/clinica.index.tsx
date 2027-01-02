import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/clinica/")({
  staticData: { sitemap: "exclude-subtree" },
  beforeLoad: () => {
    throw redirect({ to: "/clinica/resultado" });
  },
});

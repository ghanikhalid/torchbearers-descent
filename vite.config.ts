import { defineConfig, type Plugin } from "vite";

function stalkerDevPlugin(): Plugin {
  return {
    name: "stalker-dev",
    configureServer(server) {
      server.middlewares.use("/api/stalker-turn", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        const chunks: Buffer[] = [];
        req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        req.on("end", async () => {
          const { handleStalkerRequest } = await import("./src/agents/llm");
          const ac = new AbortController();
          const timer = setTimeout(() => ac.abort(), 1200);
          try {
            const result = await handleStalkerRequest(Buffer.concat(chunks).toString("utf8"), ac.signal);
            res.statusCode = result.status;
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify(result.json));
          } finally {
            clearTimeout(timer);
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [stalkerDevPlugin()],
  server: { port: 5173 },
});

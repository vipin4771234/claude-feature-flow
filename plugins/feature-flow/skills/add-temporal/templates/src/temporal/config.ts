// Temporal connection settings, all from environment variables, so the same
// code runs on a laptop (dev server), in Docker/Kubernetes and on Temporal Cloud.
//
//   TEMPORAL_ADDRESS      host:port of the Temporal frontend   (default localhost:7233)
//   TEMPORAL_NAMESPACE    namespace                            (default "default")
//   TEMPORAL_TASK_QUEUE   task queue this app's workers poll   (default "__APP_NAME__")
//   TEMPORAL_API_KEY      Temporal Cloud API key (turns on TLS); never commit it
//   TEMPORAL_TLS          "true" to use TLS without an API key (self-hosted with TLS)

export const temporalConfig = {
  address: process.env.TEMPORAL_ADDRESS ?? "localhost:7233",
  namespace: process.env.TEMPORAL_NAMESPACE ?? "default",
  taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? "__APP_NAME__",
  apiKey: process.env.TEMPORAL_API_KEY || undefined,
  tls: process.env.TEMPORAL_TLS === "true" || !!process.env.TEMPORAL_API_KEY,
};

export function connectionOptions() {
  return {
    address: temporalConfig.address,
    ...(temporalConfig.tls ? { tls: true as const } : {}),
    ...(temporalConfig.apiKey ? { apiKey: temporalConfig.apiKey } : {}),
  };
}

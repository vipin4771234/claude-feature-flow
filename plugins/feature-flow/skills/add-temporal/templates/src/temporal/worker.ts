// The worker: the program that runs this app's workflows and activities.
// Start: <package manager> run worker. Run more copies to share the load;
// stopping one is safe, Temporal hands its work to the others.

import { NativeConnection, Worker } from "@temporalio/worker";
import * as activities from "./activities";
import { connectionOptions, temporalConfig } from "./config";

async function main() {
  const connection = await NativeConnection.connect(connectionOptions());
  const worker = await Worker.create({
    connection,
    namespace: temporalConfig.namespace,
    taskQueue: temporalConfig.taskQueue,
    workflowsPath: require.resolve("./workflows"),
    activities,
  });
  console.log(
    `Temporal worker on ${temporalConfig.address}, queue "${temporalConfig.taskQueue}"`,
  );
  // Worker.run() stops cleanly on SIGINT/SIGTERM (Kubernetes sends SIGTERM).
  await worker.run();
  await connection.close();
}

main().catch((err) => {
  console.error("Worker failed:", err);
  process.exit(1);
});

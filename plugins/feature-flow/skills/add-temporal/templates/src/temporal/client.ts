// One shared Temporal client for the API/server code: start workflows, send
// signals and updates, ask status. Never import this from workflow code.

import { Client, Connection } from "@temporalio/client";
import { connectionOptions, temporalConfig } from "./config";

let clientPromise: Promise<Client> | undefined;

export function getTemporalClient(): Promise<Client> {
  clientPromise ??= Connection.connect(connectionOptions()).then(
    (connection) =>
      new Client({ connection, namespace: temporalConfig.namespace }),
  );
  return clientPromise;
}

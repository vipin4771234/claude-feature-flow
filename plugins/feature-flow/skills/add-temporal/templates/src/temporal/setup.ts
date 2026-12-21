// One-time setup per Temporal environment: register the search attributes the
// workflows write to. Safe to run again. On Temporal Cloud, add them in the
// Cloud UI or with tcld instead (this call needs operator rights).
// Run: <package manager> run temporal:setup

import { Connection } from "@temporalio/client";
import { temporal } from "@temporalio/proto";
import { connectionOptions, temporalConfig } from "./config";

const KEYWORD =
  temporal.api.enums.v1.IndexedValueType.INDEXED_VALUE_TYPE_KEYWORD;

/** Add every search attribute your workflows use. */
export const SEARCH_ATTRIBUTES: Record<
  string,
  temporal.api.enums.v1.IndexedValueType
> = {
  ProcessStatus: KEYWORD,
};

async function main() {
  const connection = await Connection.connect(connectionOptions());
  const existing = await connection.operatorService.listSearchAttributes({
    namespace: temporalConfig.namespace,
  });
  const missing = Object.fromEntries(
    Object.entries(SEARCH_ATTRIBUTES).filter(
      ([name]) => !(name in (existing.customAttributes ?? {})),
    ),
  );
  if (Object.keys(missing).length) {
    await connection.operatorService.addSearchAttributes({
      namespace: temporalConfig.namespace,
      searchAttributes: missing,
    });
    console.log("Added search attributes:", Object.keys(missing).join(", "));
  } else {
    console.log("Search attributes already registered.");
  }
  await connection.close();
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

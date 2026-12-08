import { openDB, type DBSchema, type IDBPDatabase } from "idb";

const WORKSPACE_DATABASE_NAME = "compiler-explorer";
const WORKSPACE_DATABASE_VERSION = 2;

export interface WorkspaceDatabase extends DBSchema {
  projects: { key: string; value: unknown };
  mappings: { key: string; value: unknown };
  traces: { key: string; value: unknown };
}

/** Applies ordered schema upgrades for both new installations and existing browser data. */
function upgradeWorkspaceDatabase(
  database: IDBPDatabase<WorkspaceDatabase>,
  oldVersion: number,
): void {
  if (oldVersion < 1) {
    database.createObjectStore("projects");
    database.createObjectStore("traces");
  }
  if (oldVersion < 2) {
    database.createObjectStore("mappings");
  }
}

/** Opens the versioned browser database and releases old connections when another tab upgrades it. */
export function openWorkspaceDatabase(): Promise<IDBPDatabase<WorkspaceDatabase>> {
  return new Promise((resolve, reject) => {
    let upgradeBlocked = false;
    const openingDatabase = openDB<WorkspaceDatabase>(
      WORKSPACE_DATABASE_NAME,
      WORKSPACE_DATABASE_VERSION,
      {
        upgrade: upgradeWorkspaceDatabase,
        blocked() {
          upgradeBlocked = true;
          reject(
            new Error("Close other Compiler Explorer tabs and reload to update browser storage."),
          );
        },
        blocking() {
          void openingDatabase.then((database) => database.close());
        },
      },
    );
    openingDatabase.then((database) => {
      // A blocked request can finish after its caller has already shown recovery instructions.
      if (upgradeBlocked) {
        database.close();
      } else {
        resolve(database);
      }
    }, reject);
  });
}

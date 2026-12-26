
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";

import "./styles/Sofsure-HRMS-Brand.css";
import "./styles/variables.css";
import "./styles/global.css";
import "./index.css";

import App from "./App.jsx";
import { queryClient } from "./api/queryClient";

const persister = createSyncStoragePersister({
  storage: window.sessionStorage,
  key: "SOFSURE_HRMS_QUERY_CACHE",
  throttleTime: 1000,
});

const persistOptions = {
  persister,
  maxAge: 30 * 60 * 1000,
  buster: "sofsure-hrms-v1",
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === "success" &&
      query.queryKey[0] === "employees" &&
      query.queryKey[1] === "directory",
  },
};

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
    >
      <App />
    </PersistQueryClientProvider>
  </StrictMode>
);

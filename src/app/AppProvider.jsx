/* eslint-disable react/prop-types */
import { createContext, useContext, useEffect, useState } from "react";

import { getPdbs } from "./utils";
import { apiUrl } from "../lib/api";

const globalAppContext = createContext(null);

const AppProvider = ({ children }) => {
  const [data, setData] = useState(null);
  const [pdbs, setPdbs] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(apiUrl("/api/v1/rc-hydrolase/pairs"));
        if (!response.ok) {
          throw new Error(`RC-Hydrolase API returned ${response.status}`);
        }

        const rcData = await response.json();
        const pairs = Array.isArray(rcData.data) ? rcData.data : [];
        setData(pairs);
        setPdbs(getPdbs(pairs));
      } catch (error) {
        console.error("Unable to load RC-Hydrolase data:", error);
        setData([]);
        setPdbs([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const value = { data, pdbs, isLoading };

  return (
    <globalAppContext.Provider value={value}>
      {children}
    </globalAppContext.Provider>
  );
};

// Custom hook to use the context
export const useGlobalAppContext = () => {
  const context = useContext(globalAppContext);
  if (!context) {
    console.error("useGlobalAppContext must be used within a AppProvider");
  }
  return context;
};

export default AppProvider;

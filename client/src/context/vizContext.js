import { createContext, useContext } from 'react';
import defaultVizOptions from './vizDefaults';

const VizOptionsContext = createContext({ vizOptions: defaultVizOptions, setVizOptions: () => {} });

export function useVizOptions() {
  return useContext(VizOptionsContext);
}

export default VizOptionsContext;

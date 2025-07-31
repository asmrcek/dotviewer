import {applyMiddleware, createStore, Store} from "redux";
import {createLogger} from "redux-logger";
import rootReducer from "./rootReducer";
import {DotconverterState} from "./state/types";
import {defaultDotconverterState} from "./state/constants";
import {postInitState} from "./state/postInit";

////////////////////////////////////////////////////////////////////////////////

// function configureStore(initialState?: object)
// {
//   // configure middlewares
//   //const middlewares = [epicMiddleware];
//   const middlewares = [];
//   // compose enhancers
//   const enhancer = composeEnhancers(applyMiddleware(...middlewares));
//   // create store
//   return createStore(rootReducer, initialState!, enhancer);
// }

export function configureStore (initialState: DotconverterState = defaultDotconverterState)
{
  const middlewares = [];

  if (process.env.NODE_ENV === "development")
  {
    const loggerMiddleware = createLogger();

    middlewares.push (loggerMiddleware);
  }

  const initalStateWithPostInit = postInitState (initialState);

  const store: Store<DotconverterState> = createStore (rootReducer, initalStateWithPostInit, applyMiddleware(...middlewares));

  return store;
}

// const store: Store<DotconverterState> = configureStore (defaultDotconverterState);
//
// export const DotconverterStore = store;
// export default store;

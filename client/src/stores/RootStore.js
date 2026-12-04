import { createContext, useContext } from 'react';
import { services as realServices } from '../services/index.js';
import { AlertStore } from './AlertStore.js';
import { AuthStore } from './AuthStore.js';
import { FeedStore } from './FeedStore.js';
import { ProjectStore } from './ProjectStore.js';
import { ReviewStore } from './ReviewStore.js';

// Creates every store and hands each one the services it needs.
// Tests construct it with fake services built from fixtures.
export class RootStore {
  constructor(services = realServices) {
    this.auth = new AuthStore(this, services.auth);
    this.projects = new ProjectStore(this, services.projects, services.comparisons);
    this.review = new ReviewStore(this, services.changes);
    this.feed = new FeedStore(this, services.changes);
    this.alerts = new AlertStore(this, services.alerts);
  }

  // Clears all user data, so nothing from one login is visible in the next.
  reset() {
    this.projects.reset();
    this.review.reset();
    this.feed.reset();
    this.alerts.reset();
  }
}

export const StoreContext = createContext(null);

// Usage in a component: const { auth, projects } = useStores();
export function useStores() {
  const stores = useContext(StoreContext);
  if (!stores) throw new Error('useStores must be used inside <StoreContext.Provider>.');
  return stores;
}

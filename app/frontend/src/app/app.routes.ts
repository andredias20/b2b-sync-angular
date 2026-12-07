import { Routes } from '@angular/router';

// Both URLs share the root presentation, populated by the BFF request context.
export const routes: Routes = [
  { path: '', children: [] },
  { path: 'login', children: [] }
];

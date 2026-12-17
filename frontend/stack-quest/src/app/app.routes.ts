import { Routes } from '@angular/router';

// Every page is lazy-loaded so three.js only downloads when a 3D page is opened.
export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/world').then((m) => m.WorldPage), title: 'StackQuest · Citadel' },
  { path: 'island/:id', loadComponent: () => import('./pages/island').then((m) => m.IslandPage), title: 'StackQuest · Island' },
  { path: 'play/:island/:level', loadComponent: () => import('./pages/play').then((m) => m.PlayPage), title: 'StackQuest · Encounter' },
  { path: 'review', loadComponent: () => import('./pages/play').then((m) => m.PlayPage), data: { review: true }, title: 'StackQuest · Daily Review' },
  { path: 'cards', loadComponent: () => import('./pages/cards').then((m) => m.CardsPage), title: 'StackQuest · Flash Cards' },
  { path: 'mastery', loadComponent: () => import('./pages/mastery').then((m) => m.MasteryPage), title: 'StackQuest · Mastery' },
  { path: 'library', loadComponent: () => import('./pages/library').then((m) => m.LibraryPage), title: 'StackQuest · Library' },
  { path: 'account', loadComponent: () => import('./pages/account').then((m) => m.AccountPage), title: 'StackQuest · Account' },
  { path: '**', redirectTo: '' },
];

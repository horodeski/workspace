import { createBrowserRouter } from 'react-router-dom';
import { Layout } from './Layout';
import { PageLoading } from '@/components/Spinner';
import { NotFoundPage } from './NotFoundPage';
import { RouteError } from './RouteError';

/** Each page is its own chunk so heavy deps (Tiptap, react-day-picker) load on demand. */
export const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    // Shown while the first (lazy) page chunk loads.
    HydrateFallback: () => <PageLoading className="min-h-screen" />,
    children: [
      {
        path: '/',
        lazy: async () => ({ Component: (await import('../features/calendar/pages/CalendarPage')).CalendarPage }),
      },
      {
        path: '/routine',
        lazy: async () => ({ Component: (await import('../features/routine/pages/RoutinePage')).RoutinePage }),
      },
      {
        path: '/boards',
        lazy: async () => ({ Component: (await import('../features/board-module/pages/BoardModulePage')).BoardModulePage }),
      },
      {
        path: '/weekly-review',
        lazy: async () => ({ Component: (await import('../features/weekly-review/pages/WeeklyReviewPage')).WeeklyReviewPage }),
      },
      {
        path: '/weekly-review/:year/:week',
        lazy: async () => ({
          Component: (await import('../features/weekly-review/pages/WeeklyReviewEditPage')).WeeklyReviewEditPage,
        }),
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);

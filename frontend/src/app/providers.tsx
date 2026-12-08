import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { AuthBootstrap } from '../features/auth/AuthBootstrap';
import { RealtimeProvider } from '../shared/socket/RealtimeProvider';
import { ThemeProvider } from '../shared/theme/ThemeProvider';
import { router } from './router';
import { store } from './store';
import { ErrorBoundary } from '../shared/components/ErrorBoundary';

export function AppProviders() {
    return (
        <ErrorBoundary>
            <ThemeProvider>
                <Provider store={store}>
                    <AuthBootstrap>
                        <RealtimeProvider>
                            <RouterProvider router={router} />
                        </RealtimeProvider>
                    </AuthBootstrap>
                </Provider>
            </ThemeProvider>
        </ErrorBoundary>
    );
}

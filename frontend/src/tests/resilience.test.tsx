import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ErrorBoundary } from '../shared/components/ErrorBoundary';

function Boom({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Simulated render crash');
  }
  return <div data-testid="healthy-child">Healthy content</div>;
}

describe('Task #12 Frontend ErrorBoundary & NotFoundPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('catches render errors in ErrorBoundary and renders recovery controls instead of white screen', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const reloadSpy = vi.fn();
    vi.stubGlobal('location', {
      ...window.location,
      reload: reloadSpy,
      assign: vi.fn(),
    });

    render(
      <ErrorBoundary>
        <Boom shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Simulated render crash')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reload page/i }));
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('renders 404 NotFoundPage with links back to Home and Discover', () => {
    render(
      <MemoryRouter initialEntries={['/unknown-route']}>
        <NotFoundPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Error 404')).toBeInTheDocument();
    expect(screen.getByText('Page not found')).toBeInTheDocument();

    const homeLink = screen.getByRole('link', { name: /Go home/i });
    const discoverLink = screen.getByRole('link', { name: /Explore Discover/i });

    expect(homeLink).toHaveAttribute('href', '/');
    expect(discoverLink).toHaveAttribute('href', '/discover');
  });
});
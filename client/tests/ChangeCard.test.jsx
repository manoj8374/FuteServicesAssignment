import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ChangeCard from '../src/components/ChangeCard.jsx';
import {
  approvedAreaChange,
  pendingFacadeChange,
  unverifiedChange,
} from '../src/fixtures/changes.js';

describe('ChangeCard', () => {
  it('shows old and new value with the evidence from both versions', () => {
    render(<ChangeCard change={pendingFacadeChange} />);

    expect(screen.getByRole('heading', { name: 'Entrance facade' })).toBeInTheDocument();
    expect(screen.getByText('limestone')).toBeInTheDocument();
    expect(screen.getByText('terracotta')).toBeInTheDocument();
    expect(screen.getByText('Entrance facade: limestone.')).toBeInTheDocument();
    expect(screen.getByText('Entrance facade: terracotta.')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });

  it('labels only the impacts the AI inferred', () => {
    render(<ChangeCard change={pendingFacadeChange} />);

    const marketing = screen.getByText('Update brochure renders.').closest('li');
    const design = screen.getByText('Revise facade drawings.').closest('li');
    expect(within(marketing).getByText('AI-inferred')).toBeInTheDocument();
    expect(within(design).queryByText('AI-inferred')).not.toBeInTheDocument();
  });

  it('warns when the evidence could not be verified, and not otherwise', () => {
    const { unmount } = render(<ChangeCard change={unverifiedChange} />);
    expect(screen.getByText(/Unverified:/)).toBeInTheDocument();
    expect(screen.getByText(/cannot be approved/)).toBeInTheDocument();
    unmount();

    render(<ChangeCard change={pendingFacadeChange} />);
    expect(screen.queryByText(/Unverified:/)).not.toBeInTheDocument();
  });

  it('shows who decided and their comment once a change is approved', () => {
    render(<ChangeCard change={approvedAreaChange} />);
    expect(screen.getByText(/Approved by Alpha Reviewer/)).toBeInTheDocument();
    expect(screen.getByText(/Confirmed with design lead\./)).toBeInTheDocument();
  });
});

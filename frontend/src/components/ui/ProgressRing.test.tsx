import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressRing } from './ProgressRing';

describe('ProgressRing', () => {
  it('renders an accessible ring with progress-scaled stroke offset', () => {
    const { container } = render(<ProgressRing value={50} size={100} stroke={10} />);

    const ring = screen.getByRole('img', { name: '50 percent complete' });
    expect(ring).toBeInTheDocument();

    const circles = container.querySelectorAll('circle');
    expect(circles).toHaveLength(2);
    const radius = (100 - 10) / 2;
    const circumference = 2 * Math.PI * radius;
    expect(circles[1]).toHaveAttribute('stroke-dasharray', String(circumference));
    expect(Number(circles[1]?.getAttribute('stroke-dashoffset'))).toBeCloseTo(circumference / 2, 5);
  });

  it('clamps values above 100 and below 0', () => {
    const { container: full } = render(<ProgressRing value={150} ariaLabel="Full" />);
    const fullOffset = Number(full.querySelectorAll('circle')[1]?.getAttribute('stroke-dashoffset'));
    expect(fullOffset).toBeCloseTo(0, 5);

    const { container: empty } = render(<ProgressRing value={-20} ariaLabel="Empty" />);
    const emptyCircle = empty.querySelectorAll('circle')[1];
    const circumference = Number(emptyCircle?.getAttribute('stroke-dasharray'));
    expect(Number(emptyCircle?.getAttribute('stroke-dashoffset'))).toBeCloseTo(circumference, 5);
  });

  it('uses custom colours and renders children centered in the ring', () => {
    const { container } = render(
      <ProgressRing value={25} color="#ff0000" trackColor="#123456" ariaLabel="Focus progress">
        <span>25:00</span>
      </ProgressRing>,
    );

    const circles = container.querySelectorAll('circle');
    expect(circles[0]).toHaveAttribute('stroke', '#123456');
    expect(circles[1]).toHaveAttribute('stroke', '#ff0000');
    expect(screen.getByRole('img', { name: 'Focus progress' })).toBeInTheDocument();
    expect(screen.getByText('25:00')).toBeInTheDocument();
  });
});

// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlanCards } from './Plans.jsx';
import { PlanCard } from './plans/PlanCard.jsx';
import { ShareModal } from './ShareModal.jsx';
import { SharePoster } from './plans/SharePoster.jsx';
import { shareElementAsImage } from './plans/shareImage.js';

vi.mock('html2canvas', () => ({
  default: vi.fn(async () => ({ toBlob: (cb) => cb(new Blob(['png'], { type: 'image/png' })) })),
}));

const card = {
  member_id: 'a',
  name: 'Aarav',
  age: 8,
  risk: 'high',
  headline: 'A plan for Aarav',
  tips: [
    { text: 'Play at 14:00', physics: 'The mixing layer is deepest' },
    { text: 'Keep windows shut', physics: 'Walls block particles' },
  ],
  numbers: {
    baseline: { startHour: 7, endHour: 9 },
    recommended: { startHour: 14, endHour: 16 },
    doseSavedUg: 421,
    cigarettesSaved: 1.2,
    changed: true,
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('PlanCard', () => {
  it('shows who it is for, the risk, the tips with their physics, and the dose saved', () => {
    render(<PlanCard card={card} lang="en" onShare={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Aarav' })).toBeInTheDocument();
    expect(screen.getByText('high')).toBeInTheDocument();
    expect(screen.getByText('Play at 14:00')).toBeInTheDocument();
    expect(screen.getByText('The mixing layer is deepest')).toBeInTheDocument();
    expect(screen.getByText('A plan for Aarav')).toBeInTheDocument();
    expect(screen.getByText('421 µg')).toBeInTheDocument();
    expect(screen.getByText('1.2')).toBeInTheDocument();
  });

  it('shows the move from the usual time to the better one, with an accessible label', () => {
    render(<PlanCard card={card} lang="en" onShare={vi.fn()} />);
    expect(screen.getByLabelText('07:00 to 14:00')).toBeInTheDocument();
  });

  it('hides the time shift when nothing changes', () => {
    const same = { ...card, numbers: { ...card.numbers, changed: false } };
    render(<PlanCard card={same} lang="en" onShare={vi.fn()} />);
    expect(screen.queryByLabelText(/to 14:00/)).toBeNull();
  });

  it('works without a headline', () => {
    render(<PlanCard card={{ ...card, headline: null }} lang="en" onShare={vi.fn()} />);
    expect(screen.queryByText('A plan for Aarav')).toBeNull();
  });

  it('reads the plan aloud in the chosen language', async () => {
    const speech = { cancel: vi.fn(), speak: vi.fn() };
    vi.stubGlobal('speechSynthesis', speech);
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(text) {
          this.text = text;
        }
      },
    );
    render(<PlanCard card={card} lang="hi" onShare={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /सुनें/ }));
    const utterance = speech.speak.mock.calls[0][0];
    expect(utterance.lang).toBe('hi-IN');
    expect(utterance.text).toContain('Aarav');
    expect(utterance.text).toContain('Play at 14:00 The mixing layer is deepest');
  });

  it('hands the card to the share flow', async () => {
    const onShare = vi.fn();
    render(<PlanCard card={card} lang="en" onShare={onShare} />);
    await userEvent.click(screen.getByRole('button', { name: 'Share to WhatsApp' }));
    expect(onShare).toHaveBeenCalledWith(card);
  });
});

describe('PlanCards', () => {
  const plan = {
    summary: 'Smog is heavy.',
    cards: [card, { ...card, member_id: 'b', name: 'Dadi' }],
  };

  it('lists one card per person under a header with the family total', () => {
    render(<PlanCards plan={plan} lang="en" onShare={vi.fn()} />);
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByText('2.4')).toBeInTheDocument(); // 1.2 + 1.2
    expect(screen.getByText('Smog is heavy.')).toBeInTheDocument();
  });

  it('falls back to a default subtitle and shows an AI note when there is one', () => {
    render(
      <PlanCards
        plan={{ ...plan, summary: null, note: 'AI unavailable right now' }}
        lang="en"
        onShare={vi.fn()}
      />,
    );
    expect(screen.getByText('Best time to step out, for each person.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('AI unavailable right now');
  });
});

describe('SharePoster', () => {
  it('shows the name, cigarettes saved, better time and two tips', () => {
    render(<SharePoster card={card} lang="en" />);
    expect(screen.getByText('Aarav')).toBeInTheDocument();
    expect(screen.getByText('1.2')).toBeInTheDocument();
    expect(screen.getByText(/14:00 – 16:00/)).toBeInTheDocument();
    expect(screen.getByText(/Play at 14:00/)).toBeInTheDocument();
    expect(screen.getByText(/not medical advice/)).toBeInTheDocument();
  });
  it('omits the time line when there is no recommendation', () => {
    const noTime = { ...card, numbers: { ...card.numbers, recommended: null } };
    render(<SharePoster card={noTime} lang="en" />);
    expect(screen.queryByText(/⏰/)).toBeNull();
  });
});

describe('ShareModal', () => {
  it('is a modal dialog showing the poster', () => {
    render(<ShareModal card={card} lang="en" onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Share card' })).toHaveAttribute(
      'aria-modal',
      'true',
    );
  });
  it('closes with the close button, with Escape, and by clicking outside', async () => {
    const onClose = vi.fn();
    const { container } = render(<ShareModal card={card} lang="en" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(container.querySelector('button[aria-hidden="true"]'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
  it('stops listening for Escape once it is closed', async () => {
    const onClose = vi.fn();
    const { unmount } = render(<ShareModal card={card} lang="en" onClose={onClose} />);
    unmount();
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('shareElementAsImage', () => {
  const element = document.createElement('div');
  const stubDownload = () => {
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:x') });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    return { click, open };
  };

  it('uses the phone share sheet when it can send files', async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal('navigator', { canShare: () => true, share });
    await shareElementAsImage(element);
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].files[0].name).toBe('saans.png');
  });

  it('downloads the picture and opens WhatsApp where file sharing is unavailable', async () => {
    vi.stubGlobal('navigator', {});
    const { click, open } = stubDownload();
    await shareElementAsImage(element);
    expect(click).toHaveBeenCalled();
    expect(open.mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });

  it('does the same when the person cancels the share sheet', async () => {
    vi.stubGlobal('navigator', {
      canShare: () => true,
      share: vi.fn(async () => Promise.reject(new Error('cancelled'))),
    });
    const { open } = stubDownload();
    await shareElementAsImage(element);
    expect(open).toHaveBeenCalled();
  });
});

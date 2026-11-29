// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoomCalc } from './RoomCalc.jsx';
import { Ledger } from './Ledger.jsx';
import { SkyCheck } from './SkyCheck.jsx';
import { analyseSkyPhoto } from './skyPhoto.js';
import { postSky } from '../api.js';
import { demoSnapshot } from '../../server/demo.js';
import { DEMO_FAMILY } from '../demo.js';

vi.mock('../api.js', () => ({ postSky: vi.fn() }));

const snap = demoSnapshot(28.61, 77.21, 15);
const typeInto = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('RoomCalc', () => {
  it('shows the indoor level, the indoor/outdoor ratio and the time to clean', () => {
    render(<RoomCalc snap={snap} lang="en" />);
    expect(screen.getByRole('status')).toHaveTextContent('I/O ratio');
    expect(screen.getByRole('status')).toHaveTextContent('Time to clean');
    expect(screen.getByText('µg/m³ PM2.5 indoors')).toBeInTheDocument();
  });

  it('shows the benefit of a purifier once one is entered', () => {
    render(<RoomCalc snap={snap} lang="en" />);
    expect(screen.queryByText(/With the purifier/)).toBeNull();
    typeInto(/Purifier CADR/, '200');
    expect(screen.getByText(/With the purifier/)).toBeInTheDocument();
  });

  it('shows no result while the room volume is invalid', () => {
    render(<RoomCalc snap={snap} lang="en" />);
    typeInto(/Room volume/, '0');
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('Ledger', () => {
  const rowCount = () => screen.getAllByRole('listitem').length;

  it('compares every travel choice', () => {
    render(<Ledger snap={snap} family={DEMO_FAMILY} lang="en" />);
    expect(rowCount()).toBeGreaterThanOrEqual(8);
    expect(screen.getByText('Walk')).toBeInTheDocument();
    expect(screen.getAllByText(/Indicative emission factors/).length).toBeGreaterThan(0);
  });

  it('lets you pick whose lungs the trip is for', async () => {
    render(<Ledger snap={snap} family={DEMO_FAMILY} lang="en" />);
    const walkDose = () =>
      within(screen.getByText('Walk').closest('li')).getByText(/µg ≈/).textContent;
    const child = walkDose(); // the first person, Aarav (8), is selected by default
    await userEvent.selectOptions(screen.getByLabelText('Name'), '2'); // Meera (34)
    expect(walkDose()).not.toBe(child);
  });

  it('shows nothing for a zero-length trip', () => {
    render(<Ledger snap={snap} family={DEMO_FAMILY} lang="en" />);
    typeInto('km', '0');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});

describe('analyseSkyPhoto', () => {
  beforeEach(() => {
    vi.stubGlobal('createImageBitmap', async () => ({ width: 640, height: 480 }));
    const context = {
      drawImage: vi.fn(),
      getImageData: (_x, _y, w, h) => ({
        data: new Uint8ClampedArray(w * h * 4).fill(180),
        width: w,
        height: h,
      }),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/jpeg;base64,QUJD',
    );
  });

  it('scores haze on a small copy and prepares a base64 JPEG for upload', async () => {
    const { haze, imageBase64 } = await analyseSkyPhoto(new Blob(['x']));
    expect(haze.score).toBeGreaterThanOrEqual(0);
    expect(haze.score).toBeLessThanOrEqual(100);
    expect(haze.label).toBeTruthy();
    expect(imageBase64).toBe('QUJD');
  });
});

describe('SkyCheck', () => {
  const photo = new File(['x'], 'sky.jpg', { type: 'image/jpeg' });

  beforeEach(() => {
    vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 100 }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      getImageData: (_x, _y, w, h) => ({
        data: new Uint8ClampedArray(w * h * 4).fill(200),
        width: w,
        height: h,
      }),
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/jpeg;base64,QUJD',
    );
  });

  const upload = () => userEvent.upload(document.querySelector('input[type="file"]'), photo);

  it('asks for a photo of the skyline first', () => {
    render(<SkyCheck lang="en" />);
    expect(screen.getByText(/Point at the distant skyline/)).toBeInTheDocument();
    expect(screen.getByText('Take a photo')).toBeInTheDocument();
  });

  it('shows the on-device haze score and then Gemini’s description', async () => {
    postSky.mockResolvedValue({ text: 'A grey, hazy skyline.' });
    render(<SkyCheck lang="en" />);
    await upload();
    expect(await screen.findByText('A grey, hazy skyline.')).toBeInTheDocument();
    expect(postSky.mock.calls[0][0]).toMatchObject({
      mime: 'image/jpeg',
      lang: 'en',
      imageBase64: 'QUJD',
    });
    expect(screen.getByText(/\/100 ·/)).toBeInTheDocument();
  });

  it('still shows the haze score when the description fails', async () => {
    postSky.mockRejectedValue(new Error('Gemini HTTP 503'));
    render(<SkyCheck lang="en" />);
    await upload();
    expect(await screen.findByText('Gemini HTTP 503')).toBeInTheDocument();
    expect(screen.getByText(/\/100 ·/)).toBeInTheDocument();
  });

  it('shows the server note when AI is not configured', async () => {
    postSky.mockResolvedValue({ text: null, note: 'GEMINI_API_KEY not set' });
    render(<SkyCheck lang="en" />);
    await upload();
    await waitFor(() => expect(screen.getByText('GEMINI_API_KEY not set')).toBeInTheDocument());
  });
});
